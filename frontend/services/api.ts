import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

const ACCESS_TOKEN_KEY = "incidenthub_access_token";
const REFRESH_TOKEN_KEY = "incidenthub_refresh_token";

const tokenListeners = new Set<() => void>();

function notifyTokenListeners(): void {
  tokenListeners.forEach((listener) => listener());
}

export const tokenStorage = {
  subscribe(listener: () => void): () => void {
    tokenListeners.add(listener);
    if (typeof window !== "undefined") {
      window.addEventListener("storage", listener);
    }
    return () => {
      tokenListeners.delete(listener);
      if (typeof window !== "undefined") {
        window.removeEventListener("storage", listener);
      }
    };
  },
  getAccessToken(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  },
  getRefreshToken(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  },
  setTokens(access: string, refresh?: string): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(ACCESS_TOKEN_KEY, access);
    if (refresh) {
      window.localStorage.setItem(REFRESH_TOKEN_KEY, refresh);
    }
    notifyTokenListeners();
  },
  clearTokens(): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    notifyTokenListeners();
  },
};

let authFailureHandler: (() => void) | null = null;

export function setAuthFailureHandler(handler: (() => void) | null): void {
  authFailureHandler = handler;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.getAccessToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refresh = tokenStorage.getRefreshToken();
  if (!refresh) {
    throw new Error("No refresh token available");
  }
  const response = await axios.post<{ access: string }>(
    `${API_BASE_URL}/api/auth/token/refresh/`,
    { refresh },
    { headers: { "Content-Type": "application/json" } }
  );
  const newAccess = response.data.access;
  tokenStorage.setTokens(newAccess);
  return newAccess;
}

const AUTH_EXEMPT_PATHS = [
  "/api/auth/login/",
  "/api/auth/register/",
  "/api/auth/token/refresh/",
];

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const statusCode = error.response?.status;
    const requestUrl = originalRequest?.url ?? "";

    const isAuthExempt = AUTH_EXEMPT_PATHS.some((path) =>
      requestUrl.includes(path)
    );

    if (
      statusCode === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthExempt
    ) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = refreshAccessToken().finally(() => {
            refreshPromise = null;
          });
        }
        const newAccess = await refreshPromise;
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        tokenStorage.clearTokens();
        if (authFailureHandler) {
          authFailureHandler();
        } else if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
