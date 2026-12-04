import { TriangleExclamationPoint, WifiOff } from "lucide-react-native";
import { type ColorTokens, Text, XStack } from "tamagui";

import { ApiError } from "@/shared/api/client";

import { EmptyState } from "./empty-state";

const RETRY = "Tentar de novo";

type ErrorStateProps = { error: unknown; onRetry: () => void; variant?: "card-inline" | "full-screen" };

/** Fixed pt-BR copy, never server text; offline when the request never got an HTTP status. */
export const ErrorState = ({ error, onRetry, variant = "full-screen" }: ErrorStateProps) => {
  if (variant === "card-inline") {
    return (
      <XStack items="center" gap={8} flexWrap="wrap">
        <Text fontSize={14} lineHeight={20} color={"mutedForeground" as ColorTokens}>
          Não deu para carregar esta parte.
        </Text>
        <Text accessibilityRole="link" onPress={onRetry} hitSlop={12} fontSize={14} fontWeight="600" color="brand">
          {RETRY}
        </Text>
      </XStack>
    );
  }
  const offline = !(error instanceof ApiError);
  return (
    <EmptyState
      icon={offline ? WifiOff : TriangleExclamationPoint}
      title={offline ? "Sem internet" : "Não deu para carregar"}
      body={offline ? "Quando a conexão voltar, toque em Tentar de novo." : "Confira a internet e tente de novo."}
      action={{ label: RETRY, onPress: onRetry }}
    />
  );
};
