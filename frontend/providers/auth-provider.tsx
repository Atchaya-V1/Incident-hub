"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { setAuthFailureHandler, tokenStorage } from "@/services/api";
import { authService } from "@/services/auth";
import type {
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
  UserProfile,
} from "@/types/api";

export const AUTH_ME_QUERY_KEY = ["auth", "me"] as const;

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginRequest) => Promise<void>;
  register: (payload: RegisterRequest) => Promise<RegisterResponse>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const subscribeEmpty = (cb: () => void) => tokenStorage.subscribe(cb);
const getClientHasToken = () => Boolean(tokenStorage.getAccessToken());
const getServerHasToken = () => false;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const hasToken = useSyncExternalStore(
    subscribeEmpty,
    getClientHasToken,
    getServerHasToken
  );

  const userQuery = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: () => authService.getMe(),
    enabled: hasToken,
    retry: false,
  });

  const logout = useCallback(() => {
    authService.logout();
    queryClient.clear();
    router.replace("/login");
  }, [queryClient, router]);

  useEffect(() => {
    setAuthFailureHandler(() => {
      queryClient.clear();
      router.replace("/login");
    });
    return () => setAuthFailureHandler(null);
  }, [queryClient, router]);

  const login = useCallback(
    async (payload: LoginRequest) => {
      await authService.login(payload);
      await queryClient.fetchQuery({
        queryKey: AUTH_ME_QUERY_KEY,
        queryFn: () => authService.getMe(),
      });
      router.push("/dashboard");
    },
    [queryClient, router]
  );

  const registerUser = useCallback(
    async (payload: RegisterRequest) => {
      const created = await authService.register(payload);
      router.push("/login?registered=1");
      return created;
    },
    [router]
  );

  const refreshUser = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: hasToken ? (userQuery.data ?? null) : null,
      isAuthenticated: Boolean(hasToken && userQuery.data),
      isLoading: hasToken && userQuery.isLoading,
      login,
      register: registerUser,
      logout,
      refreshUser,
    }),
    [hasToken, userQuery.data, userQuery.isLoading, login, registerUser, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
