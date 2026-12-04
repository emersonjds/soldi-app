import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { TamaguiProvider } from "tamagui";

import { config } from "../../../tamagui.config";

export const createTestQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

export const createWrapper = (queryClient = createTestQueryClient()) => {
  const TestProviders = ({ children }: PropsWithChildren) => (
    <TamaguiProvider config={config} defaultTheme="light">
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </TamaguiProvider>
  );
  return TestProviders;
};
