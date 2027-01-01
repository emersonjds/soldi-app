import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { PortalHost } from "@rn-primitives/portal";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type PropsWithChildren, useEffect, useState } from "react";
import { AppState } from "react-native";

import { leaveWhenSessionEnds, refetchSession } from "@/entities/session/model";
import { ToastHost } from "@/shared/ui/undo-toast";

/** Mirrors the web app's query defaults: short stale time, no refetch storms on focus. */
const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
      },
    },
  });

export const AppProviders = ({ children }: PropsWithChildren) => {
  const [queryClient] = useState(createQueryClient);
  useEffect(() => leaveWhenSessionEnds(queryClient), [queryClient]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") void refetchSession(queryClient);
    });
    return () => subscription.remove();
  }, [queryClient]);
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  if (!fontsLoaded && !fontError) return null;
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ToastHost />
      <PortalHost />
    </QueryClientProvider>
  );
};
