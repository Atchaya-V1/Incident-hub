"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AUTH_ME_QUERY_KEY, useAuth } from "@/providers/auth-provider";
import { authService } from "@/services/auth";
import type { LoginRequest, RegisterRequest } from "@/types/api";

export { AUTH_ME_QUERY_KEY, useAuth };

export function useCurrentUser() {
  const { user, isLoading, isAuthenticated } = useAuth();
  return {
    data: user,
    isLoading,
    isAuthenticated,
    isError: false,
  };
}

export function useLogin() {
  const { login } = useAuth();
  return useMutation({
    mutationFn: (payload: LoginRequest) => login(payload),
  });
}

export function useRegister() {
  const { register } = useAuth();
  return useMutation({
    mutationFn: (payload: RegisterRequest) => register(payload),
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authService.updateMe,
    onSuccess: (updated) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, updated);
    },
  });
}

export function useLogout() {
  const { logout } = useAuth();
  return logout;
}
