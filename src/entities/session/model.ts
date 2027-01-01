import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import { cancelReminders } from "@/entities/bill/@x/session";
import { resetSelectedMonth } from "@/entities/month/@x/session";
import { ApiError, api, dataOrThrow, okOrThrow, type Schemas } from "@/shared/api/client";
import { onSessionEnded, sessionCookieStore } from "@/shared/api/cookie-middleware";
import { useToastStore } from "@/shared/ui/undo-toast";

import { useLockStore } from "./lock";

export type Session = Schemas["User"];

const SESSION_QUERY_KEY = ["session"] as const;

const dropReminders = () => void cancelReminders().catch(() => undefined);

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

export const refetchSession = (queryClient: QueryClient) => queryClient.refetchQueries({ queryKey: SESSION_QUERY_KEY });

/** A read already on its way would answer with the session as it was before this write. */
const writeSession = async (
  queryClient: QueryClient,
  next: Session | ((current: Session | null | undefined) => Session | null | undefined),
) => {
  await queryClient.cancelQueries({ queryKey: SESSION_QUERY_KEY });
  queryClient.setQueryData<Session | null>(SESSION_QUERY_KEY, next);
};

/** Off until the session is read, after a failed refetch and when an older API leaves the field out. */
export const useFeature = (feature: Schemas["Feature"]) => {
  const session = useSession();
  return !session.isError && (session.data?.features?.includes(feature) ?? false);
};

export const useAdmin = () => useSession().data?.admin ?? false;

/** Where a signed-in user lands: onboarding until done, the tour once, then Mês. */
export const homeFor = (session: Session) => {
  if (!session.onboarded) return "/onboarding";
  if (!session.tour_seen) return "/tour";
  return "/(tabs)/month";
};

/** Nothing of a previous account survives, and a password just typed skips the biometric gate. */
const enter = async (queryClient: QueryClient, session: Session) => {
  // The session query stays: its mounted observers have to see the new user.
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_QUERY_KEY[0] });
  resetSelectedMonth();
  await writeSession(queryClient, session);
  useLockStore.getState().unlock();
  router.replace(homeFor(session));
};

export const useSignIn = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const result = await api.POST("/api/auth/sign-in", { body: credentials });
      return dataOrThrow(result);
    },
    onSuccess: (session) => enter(queryClient, session),
  });
};

export const useSignUp = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas["SignUp"]) => dataOrThrow(await api.POST("/api/auth/sign-up", { body })),
    onSuccess: (session) => enter(queryClient, session),
  });
};

/** The route redirects once the session reads onboarded; a 409 (done on another device) rereads it. */
export const useCompleteOnboarding = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas["Onboarding"]) => dataOrThrow(await api.POST("/api/onboarding", { body })),
    onSuccess: (session) => writeSession(queryClient, session),
    onError: async (error) => {
      if (error instanceof ApiError && error.status === 409) await refetchSession(queryClient);
    },
  });
};

export const useMarkTourSeen = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => okOrThrow(await api.POST("/api/me/tour-seen")),
    onSuccess: () => writeSession(queryClient, (session) => session && { ...session, tour_seen: true }),
  });
};

/** 202 whether or not the e-mail has an account. */
export const useRequestPasswordReset = () =>
  useMutation({
    mutationFn: async (email: string) => okOrThrow(await api.POST("/api/auth/password-reset", { body: { email } })),
  });

/** Nothing of the previous account survives: bill reminders, cache, picked month, the screens stacked above the tabs, then Entrar. */
const leave = (queryClient: QueryClient) => {
  dropReminders();
  queryClient.clear();
  resetSelectedMonth();
  if (router.canDismiss()) router.dismissAll();
  router.replace("/(auth)/sign-in");
};

/** The app's one query client registers here; a session the server ends leaves the way sign-out does. */
export const leaveWhenSessionEnds = (queryClient: QueryClient) => onSessionEnded(() => leave(queryClient));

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
    onSuccess: (session) => writeSession(queryClient, session),
  });
};

/** The server keeps this session and signs out every other one. */
export const useChangePassword = () =>
  useMutation({
    mutationFn: async (body: Schemas["ChangePassword"]) => okOrThrow(await api.POST("/api/me/password", { body })),
  });

/** App Store rule: deletion in the app. Only a 204 deletes; a 401 means the session died first (password changed elsewhere). */
export const useDeleteAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (password: string) => {
      const result = await api.DELETE("/api/me", { body: { password } });
      if (result.response.status === 401) return { deleted: false };
      okOrThrow(result);
      return { deleted: true };
    },
    onSuccess: async ({ deleted }) => {
      await (deleted ? sessionCookieStore.forget() : sessionCookieStore.clear());
      leave(queryClient);
      useToastStore
        .getState()
        .show(
          deleted
            ? { message: "Conta excluída" }
            : { message: "Sua sessão expirou. Entre de novo para excluir a conta.", tone: "error" },
        );
    },
  });
};
