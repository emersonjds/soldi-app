import * as Haptics from "expo-haptics";
import { PiggyBank } from "lucide-react-native";
import { useRef, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { useCofrinhos, useSaveToCofrinho, useWithdrawFromCofrinho } from "@/entities/cofrinho/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import type { Schemas } from "@/shared/api/client";
import { problemMessage } from "@/shared/api/problem-message";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents } from "@/shared/lib/tier";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";

export type CofrinhoAction = "save" | "withdraw";

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

const COPY = {
  save: { title: "Guardar em", button: "Guardar" },
  withdraw: { title: "Resgatar de", button: "Resgatar" },
} as const satisfies Record<CofrinhoAction, { title: string; button: string }>;

const nameOf = (cofrinho: Schemas["Cofrinho"]) => (cofrinho.parent ? "Sem objetivo" : cofrinho.name);

/** Guardar or Resgatar: an amount from the keypad, dated today; a resgate is capped at the balance before the API. */
const MoveCofrinhoSheet = ({
  cofrinho,
  action,
  onClose,
}: {
  cofrinho: Schemas["Cofrinho"];
  action: CofrinhoAction;
  onClose: () => void;
}) => {
  const save = useSaveToCofrinho();
  const withdraw = useWithdrawFromCofrinho();
  const move = action === "save" ? save : withdraw;
  const [amountCents, setAmountCents] = useState(0);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const moving = useRef(false);

  // Checked on submit only: the optimistic patch lowers the balance while the resgate is in flight.
  const errorOf = () => {
    if (amountCents <= 0) return "Informe um valor";
    if (action === "withdraw" && amountCents > cents(cofrinho.balance))
      return `Você tem ${formatBRL(cofrinho.balance)} neste cofrinho`;
    return null;
  };

  const submit = () => {
    if (moving.current) return;
    const error = errorOf();
    setFieldError(error);
    if (error) return;
    moving.current = true;
    move.mutate(
      { categoryId: cofrinho.category_id, amount: fromCents(amountCents) },
      {
        onSuccess: () => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
          onClose();
        },
        onError: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined),
        onSettled: () => {
          moving.current = false;
        },
      },
    );
  };

  const changeAmount = (value: number) => {
    setAmountCents(value);
    setFieldError(null);
  };

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="grow gap-5 p-4 pb-8">
      <SheetHeader title={`${COPY[action].title} ${nameOf(cofrinho)}`} onClose={onClose} />
      <View className="min-h-24 flex-1 justify-center">
        <View className="self-center border-b border-input px-8 pb-2">
          <AmountDisplay amountCents={amountCents} />
        </View>
      </View>
      <AmountKeypad amountCents={amountCents} onChange={changeAmount} />
      <View className="gap-2">
        {fieldError ? <Text className="text-destructive">{fieldError}</Text> : null}
        {move.error ? <Text className="text-destructive">{problemMessage(move.error, SAVE_FAILED)}</Text> : null}
        <Button
          className="h-13 rounded-[14px] bg-brand active:bg-brand-hover"
          testID="move-cofrinho-submit"
          disabled={move.isPending}
          onPress={submit}
        >
          {move.isPending ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className="text-base leading-6 font-semibold text-brand-foreground">{COPY[action].button}</Text>
        </Button>
      </View>
    </ScrollView>
  );
};

type MoveCofrinhoByIdProps = { cofrinhoId: string; action: CofrinhoAction; onClose: () => void };

/** The form-sheet route's body: the cofrinho from the list Economia shows; an archived one is no longer listed. */
export const MoveCofrinhoById = ({ cofrinhoId, action, onClose }: MoveCofrinhoByIdProps) => {
  const { month } = useSelectedMonth();
  const cofrinhosQuery = useCofrinhos(month);
  const cofrinho = cofrinhosQuery.data?.items.find((item) => item.category_id === cofrinhoId);
  if (cofrinho) return <MoveCofrinhoSheet cofrinho={cofrinho} action={action} onClose={onClose} />;
  if (cofrinhosQuery.isError)
    return <ErrorState error={cofrinhosQuery.error} onRetry={() => void cofrinhosQuery.refetch()} />;
  if (cofrinhosQuery.isPending)
    return (
      <ActivityIndicator accessibilityLabel="Carregando cofrinho" className="flex-1" colorClassName="accent-brand" />
    );
  return (
    <View className="flex-1 bg-background">
      <EmptyState
        icon={PiggyBank}
        title="Cofrinho não encontrado"
        body="Ele pode ter sido arquivado."
        action={{ label: "Fechar", onPress: onClose }}
      />
    </View>
  );
};
