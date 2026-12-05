import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

export const useSignOut = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.POST("/api/auth/sign-out");
    },
    onSettled: async () => {
      await sessionCookieStore.clear();
      queryClient.clear();
      resetSelectedMonth();
      router.replace("/(auth)/sign-in");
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
