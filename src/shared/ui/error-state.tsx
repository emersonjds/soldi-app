import { TriangleExclamationPoint, WifiOff } from "lucide-react-native";
import { View } from "react-native";

import { ApiError } from "@/shared/api/client";

import { EmptyState } from "./empty-state";
import { Text } from "./text";
import { TextLink } from "./text-link";

const RETRY = "Tentar de novo";

type ErrorStateProps = { error: unknown; onRetry: () => void; variant?: "card-inline" | "full-screen" };

/** Fixed pt-BR copy, never server text; offline when the request never got an HTTP status. */
export const ErrorState = ({ error, onRetry, variant = "full-screen" }: ErrorStateProps) => {
  if (variant === "card-inline") {
    return (
      <View className="flex-row flex-wrap items-center gap-2">
        <Text className="text-sm leading-5 text-muted-foreground">Não deu para carregar esta parte.</Text>
        <TextLink onPress={onRetry}>{RETRY}</TextLink>
      </View>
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
