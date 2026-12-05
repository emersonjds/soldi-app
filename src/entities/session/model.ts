import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import { resetSelectedMonth } from "@/entities/month/@x/session";
import { api, dataOrThrow, okOrThrow, type Schemas } from "@/shared/api/client";
import { sessionCookieStore } from "@/shared/api/cookie-middleware";

import { useLockStore } from "./lock";

export type Session = Schemas["User"];

const SESSION_QUERY_KEY = ["session"] as const;

export const useSession = () =>
  useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: async () => {
      const hasCookie = await sessionCookieStore.read();
      if (!hasCookie) return null;
      const result = await api.GET("/api/auth/me");
      if (result.response.status === 401) return null;
      return dataOrThrow(result);
    },
    retry: false,
  });

export const useSignIn = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const result = await api.POST("/api/auth/sign-in", { body: credentials });
      return dataOrThrow(result);
    },
    onSuccess: (session) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, session);
      useLockStore.getState().unlock();
      router.replace("/(tabs)/month");
    },
  });
};

/** Nothing of the previous account survives: cache, picked month, then Entrar. */
const leave = (queryClient: QueryClient) => {
  queryClient.clear();
  resetSelectedMonth();
  router.replace("/(auth)/sign-in");
};

export const useSignOut = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.POST("/api/auth/sign-out");
    },
    onSettled: async () => {
      await sessionCookieStore.clear();
      leave(queryClient);
    },
  });
};

export const useUpdateName = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => dataOrThrow(await api.PATCH("/api/me", { body: { name } })),
    onSuccess: (session) => queryClient.setQueryData(SESSION_QUERY_KEY, session),
  });
};

/** The server keeps this session and signs out every other one. */
export const useChangePassword = () =>
  useMutation({
    mutationFn: async (body: Schemas["ChangePassword"]) => okOrThrow(await api.POST("/api/me/password", { body })),
  });

/** App Store rule: deletion in the app. A retry after a lost 204 finds the session gone (401), so that is done too. */
export const useDeleteAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (password: string) => {
      const result = await api.DELETE("/api/me", { body: { password } });
      if (result.response.status === 401 || result.response.status === 404) return;
      okOrThrow(result);
    },
    onSuccess: async () => {
      await sessionCookieStore.forget();
      leave(queryClient);
    },
  });
};
