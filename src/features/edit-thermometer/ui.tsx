import { usePreventRemove } from "expo-router";
import { Circle, CircleDot } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";

import { useMonth } from "@/entities/month/model";
import { useSettings } from "@/entities/settings/model";
import type { Schemas } from "@/shared/api/client";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents, tierOf } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { ThermometerStrip } from "@/shared/ui/thermometer-strip";

import { ORDER_ERROR, type ThermometerField, useThermometerForm } from "./model";

const BOUND_ROWS = [
  { field: "tier_red", label: "Crítico abaixo de" },
  { field: "tier_zero", label: "Atenção abaixo de" },
  { field: "tier_yellow", label: "Apertado abaixo de" },
  { field: "tier_green", label: "Confortável abaixo de" },
] as const;

const CURRENCIES = [
  { label: "Real", available: true },
  { label: "Dólar", available: false },
  { label: "Libra", available: false },
  { label: "Euro", available: false },
];

/** The person going back; every other removal is the app's own, such as a session that ended. */
const BACK_ACTIONS = ["GO_BACK", "POP"];

const SectionLabel = ({ children }: { children: string }) => (
  <Text className="px-1 text-label-md font-semibold text-foreground">{children}</Text>
);

/** The in-app keypad types the absolute amount; −/+ flips the sign, since a bound can sit below zero. */
const SignedKeypad = ({ amountCents, onChange }: { amountCents: number; onChange: (amountCents: number) => void }) => (
  <View className="gap-1.5">
    <AmountKeypad
      amountCents={Math.abs(amountCents)}
      onChange={(typed) => onChange(amountCents < 0 ? -typed : typed)}
    />
    <Button
      variant="ghost"
      accessibilityLabel="Inverter sinal"
      className="h-11 rounded-xl bg-muted active:bg-accent"
      onPress={() => onChange(-amountCents)}
    >
      <Text className="text-headline-md font-semibold text-foreground">−/+</Text>
    </Button>
  </View>
);

const ThermometerForm = ({ settings }: { settings: Schemas["Settings"] }) => {
  const { form, values, setValue, previewBounds, orderError, dirty, pending, onSubmit } = useThermometerForm(settings);
  const month = useMonth();
  const [editing, setEditing] = useState<ThermometerField | null>(null);

  const [leave, setLeave] = useState<(() => void) | null>(null);

  usePreventRemove(dirty, ({ data, repeat }) => {
    const discardAndLeave = () => {
      form.reset();
      repeat();
    };
    if (BACK_ACTIONS.includes(data.action.type)) setLeave(() => discardAndLeave);
    else discardAndLeave();
  });

  // Today's balance as if the edited Saldo inicial were saved, in integer cents.
  const previewBalance =
    month.data && fromCents(cents(month.data.balance_today) + values.opening_balance - cents(settings.opening_balance));
  const toggle = (field: ThermometerField) => setEditing(editing === field ? null : field);
  const keypadFor = (field: ThermometerField) =>
    editing === field ? (
      <SignedKeypad amountCents={values[field]} onChange={(amountCents) => setValue(field, amountCents)} />
    ) : null;

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerClassName="gap-5 p-4 pb-8">
        <Text className="text-body-lg text-foreground">O saldo de cada dia ganha uma cor conforme estas faixas.</Text>
        <ThermometerStrip tier={previewBalance ? tierOf(previewBalance, previewBounds) : undefined} />
        <View className="gap-2">
          <Card className="gap-0 overflow-hidden p-0">
            {BOUND_ROWS.map(({ field, label }, index) => {
              const amount = formatBRL(fromCents(values[field]));
              return (
                <View key={field} className={cn(index > 0 && "border-t border-border")}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${label} ${amount}`}
                    accessibilityState={{ selected: editing === field }}
                    onPress={() => toggle(field)}
                    className={cn(
                      "min-h-14 flex-row items-center justify-between gap-3 px-4",
                      editing === field && "bg-brand-soft",
                    )}
                  >
                    <Text className="text-body-lg text-foreground">{label}</Text>
                    <Text className="text-body-lg font-semibold text-foreground tabular-nums">{amount}</Text>
                  </Pressable>
                  {orderError === field ? (
                    <Text className="px-4 pb-3 text-body-md text-destructive">{ORDER_ERROR}</Text>
                  ) : null}
                </View>
              );
            })}
          </Card>
          <Text className="px-1 text-body-md text-muted-foreground">Acima disso: Folga</Text>
          {editing && editing !== "opening_balance" ? keypadFor(editing) : null}
        </View>

        <View className="gap-2">
          <SectionLabel>Saldo inicial</SectionLabel>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Saldo inicial ${formatBRL(fromCents(values.opening_balance))}`}
            accessibilityState={{ selected: editing === "opening_balance" }}
            onPress={() => toggle("opening_balance")}
            className={cn(
              "min-h-14 justify-center rounded-xl border border-border bg-card px-4",
              editing === "opening_balance" && "border-brand",
            )}
          >
            <Text className="text-headline-sm font-bold text-foreground tabular-nums">
              {formatBRL(fromCents(values.opening_balance))}
            </Text>
          </Pressable>
          <Text className="px-1 text-body-md text-muted-foreground">
            Quanto você tinha quando começou a usar o Soldi.
          </Text>
          {keypadFor("opening_balance")}
        </View>

        <View className="gap-2">
          <SectionLabel>Moeda</SectionLabel>
          <Card className="gap-0 overflow-hidden p-0">
            {CURRENCIES.map(({ label, available }, index) => (
              <View
                key={label}
                accessible
                accessibilityRole="radio"
                accessibilityLabel={available ? label : `${label}, em breve`}
                accessibilityState={{ checked: available, disabled: !available }}
                className={cn("min-h-14 flex-row items-center gap-3 px-4", index > 0 && "border-t border-border")}
              >
                <Icon
                  as={available ? CircleDot : Circle}
                  size={22}
                  className={available ? "text-brand" : "text-muted-foreground"}
                />
                <Text className={cn("flex-1 text-body-lg", available ? "text-foreground" : "text-muted-foreground")}>
                  {label}
                </Text>
                {available ? null : <Text className="text-body-md text-muted-foreground">em breve</Text>}
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>
      <SafeAreaView edges={["bottom"]} className="border-t border-border bg-background px-4 pt-3">
        {/* Inline, not Alert.alert: a native alert draws above the privacy cover and the biometric lock. */}
        {leave ? (
          <View className="mb-3 gap-3">
            <Text className="text-base leading-6 font-semibold text-foreground">Descartar alterações?</Text>
            <View className="flex-row gap-3">
              <Button variant="outline" className="h-12 flex-1 px-2" onPress={() => setLeave(null)}>
                <Text>Continuar editando</Text>
              </Button>
              <Button variant="destructive" className="h-12 flex-1" onPress={leave}>
                <Text>Descartar</Text>
              </Button>
            </View>
          </View>
        ) : (
          <Button
            testID="thermometer-save"
            className="mb-3 h-13 rounded-[14px] bg-brand active:bg-brand-hover"
            disabled={!dirty || orderError !== undefined || pending}
            onPress={() => onSubmit()}
          >
            {pending ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
            <Text className="text-base leading-6 font-semibold text-brand-foreground">Salvar</Text>
          </Button>
        )}
      </SafeAreaView>
    </View>
  );
};

/** Termômetro: the four tier bounds and the opening balance, saved together. */
export const EditThermometer = () => {
  const settings = useSettings();
  if (settings.isPending) {
    return (
      <View className="flex-1 gap-5 bg-background p-4">
        <Skeleton className="h-12" />
        <Skeleton className="h-8" />
        <Skeleton className="h-56" />
        <Skeleton className="h-14" />
      </View>
    );
  }
  if (settings.isError) return <ErrorState error={settings.error} onRetry={() => settings.refetch()} />;
  return <ThermometerForm settings={settings.data} />;
};
