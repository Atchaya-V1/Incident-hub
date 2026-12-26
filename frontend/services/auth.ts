import { apiClient, tokenStorage } from "./api";
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  UserProfile,
} from "@/types/api";

export const authService = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>(
      "/api/auth/login/",
      payload
    );
    tokenStorage.setTokens(data.access, data.refresh);
    return data;
  },

  async register(payload: RegisterRequest): Promise<RegisterResponse> {
    const { data } = await apiClient.post<RegisterResponse>(
      "/api/auth/register/",
      payload
    );
    return data;
  },

  async getMe(): Promise<UserProfile> {
    const { data } = await apiClient.get<UserProfile>("/api/auth/me/");
    return data;
  },

  async updateMe(
    payload: Partial<Pick<UserProfile, "username" | "email" | "first_name" | "last_name">>
  ): Promise<UserProfile> {
    const { data } = await apiClient.patch<UserProfile>(
      "/api/auth/me/",
      payload
    );
    return data;
  },

  logout(): void {
    tokenStorage.clearTokens();
  },
};
