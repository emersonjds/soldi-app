import * as Haptics from "expo-haptics";
import { PiggyBank } from "lucide-react-native";
import { useRef, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { cofrinhoName, useCofrinhos, useSaveToCofrinho, useWithdrawFromCofrinho } from "@/entities/cofrinho/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { useSettings } from "@/entities/settings/model";
import type { Schemas } from "@/shared/api/client";
import { problemMessage, problemType } from "@/shared/api/problem-message";
import { todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents } from "@/shared/lib/tier";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { DateChips } from "@/shared/ui/date-chips";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";

export type CofrinhoAction = "save" | "withdraw";

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";
const SHORT_ON_DATE = "Nessa data o cofrinho ficaria sem saldo suficiente. Escolha outra data ou um valor menor.";

const COPY = {
  save: { title: "Guardar em", button: "Guardar" },
  withdraw: { title: "Resgatar de", button: "Resgatar" },
} as const satisfies Record<CofrinhoAction, { title: string; button: string }>;

/** Guardar or Resgatar: an amount from the keypad and a day up to today; a resgate is capped at the balance before the API. */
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
  const openingDate = useSettings().data?.opening_date;
  const [amountCents, setAmountCents] = useState(0);
  const [date, setDate] = useState(todayISO);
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
      { categoryId: cofrinho.category_id, amount: fromCents(amountCents), date },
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

  // Only a refused move: resetting one in flight would drop the callbacks that close the sheet.
  const clearRefusal = () => {
    setFieldError(null);
    if (move.isError) move.reset();
  };
  const changeAmount = (value: number) => {
    setAmountCents(value);
    clearRefusal();
  };
  const changeDate = (picked: string) => {
    setDate(picked);
    clearRefusal();
  };

  const refusal =
    action === "withdraw" && problemType(move.error) === "insufficient-cofrinho"
      ? SHORT_ON_DATE
      : problemMessage(move.error, SAVE_FAILED);

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="grow gap-5 p-4 pb-8">
      <SheetHeader title={`${COPY[action].title} ${cofrinhoName(cofrinho)}`} onClose={onClose} />
      <View className="min-h-16 flex-1 justify-center">
        <View className="self-center border-b border-input px-8 pb-2">
          <AmountDisplay amountCents={amountCents} />
        </View>
      </View>
      <View className="gap-3">
        <Text className="text-label-md font-semibold text-foreground">Quando foi?</Text>
        <DateChips date={date} onChange={changeDate} min={openingDate} max={todayISO()} />
      </View>
      <AmountKeypad amountCents={amountCents} onChange={changeAmount} />
      <View className="gap-2">
        {fieldError ? <Text className="text-destructive">{fieldError}</Text> : null}
        {move.error ? <Text className="text-destructive">{refusal}</Text> : null}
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
  const found = cofrinhosQuery.data?.items.find((item) => item.category_id === cofrinhoId);
  // Kept once seen: a resgate that empties Reserva Livre drops it from the list before this sheet closes.
  const [kept, keep] = useState(found);
  if (found && found !== kept) keep(found);
  const cofrinho = found ?? kept;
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
