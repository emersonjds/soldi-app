import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { Platform } from "react-native";
import { Button, Input, Sheet, Spinner, Text, ToggleGroup, XStack, YStack } from "tamagui";

import { useCategories } from "@/entities/category/model";
import { useMonth } from "@/entities/month/model";
import { useSettings } from "@/entities/settings/model";
import type { Schemas } from "@/shared/api/client";
import { calendarDay, dayMonth, previousDay, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents, TIER_LABEL, type Tier, tierOf } from "@/shared/lib/tier";
import { AmountKeypad } from "@/shared/ui/amount-keypad";
import { CategoryIcon } from "@/shared/ui/category-icon";

import { kindSchema, useAddTransactionForm } from "./model";

const KIND_LABEL: Record<Schemas["CategoryKind"], string> = { income: "Entrada", bill: "Conta", daily: "Diário" };

const KIND_OPTIONS = (["income", "bill", "daily"] as const).map((kind) => ({ kind, label: KIND_LABEL[kind] }));

const TIER_COLORS = {
  red: { background: "tierRedSoft", foreground: "tierRedForeground" },
  light_red: { background: "tierLightRedSoft", foreground: "tierLightRedForeground" },
  yellow: { background: "tierYellowSoft", foreground: "tierYellowForeground" },
  light_green: { background: "tierLightGreenSoft", foreground: "tierLightGreenForeground" },
  green: { background: "tierGreenSoft", foreground: "tierGreenForeground" },
} as const satisfies Record<Tier, { background: string; foreground: string }>;

const FieldError = ({ message }: { message?: string }) => (message ? <Text color="destructive">{message}</Text> : null);

const SectionLabel = ({ children }: { children: string }) => (
  <Text fontSize={14} fontWeight="600" color="mutedForeground">
    {children}
  </Text>
);

export const AddTransactionSheet = ({ onClose }: { onClose: () => void }) => {
  const { form, onSubmit, createTransaction, submitError } = useAddTransactionForm(onClose);
  const [kind, amountCents, date] = useWatch({ control: form.control, name: ["kind", "amountCents", "date"] });
  const { errors, isSubmitting } = form.formState;
  const saving = isSubmitting || createTransaction.isPending;
  const [pickerOpen, setPickerOpen] = useState(false);

  const categories = useCategories();
  const month = useMonth(date.slice(0, 7));
  const settings = useSettings();

  const today = todayISO();
  const yesterday = previousDay(today);
  const dateChoice = date === today ? "today" : date === yesterday ? "yesterday" : "pick";

  const visibleCategories = (categories.data ?? []).filter(
    (category) =>
      category.kind === kind && category.parent_id == null && !category.is_card_group && !category.is_savings,
  );

  const changeKind = (choice: string) => {
    const nextKind = kindSchema.parse(choice);
    form.setValue("kind", nextKind);
    // ponytail: chips list only the current kind; any kind change makes the chosen category stale
    form.setValue("categoryId", "");
  };

  const changeDate = (choice: string) => {
    if (choice === "today") form.setValue("date", today);
    if (choice === "yesterday") form.setValue("date", yesterday);
  };

  const pickDate = (event: DateTimePickerEvent, picked?: Date) => {
    setPickerOpen(false);
    if (event.type === "set" && picked) form.setValue("date", calendarDay(picked));
  };

  const openPicker = () => {
    const value = new Date(`${date}T12:00:00`);
    if (Platform.OS === "android") DateTimePickerAndroid.open({ value, mode: "date", onChange: pickDate });
    else setPickerOpen(true);
  };

  const dayRow = month.data?.days.find((candidate) => candidate.date === date);
  const signedCents = kind === "income" ? amountCents : -amountCents;
  const balance = dayRow ? fromCents(cents(dayRow.projected_balance) + signedCents) : null;
  const tier = balance && settings.data ? tierOf(balance, settings.data) : null;

  return (
    <Sheet
      open
      snapPoints={[92]}
      dismissOnSnapToBottom
      onOpenChange={(open: boolean) => {
        if (!open) onClose();
      }}
    >
      <Sheet.Overlay testID="sheet-overlay" />
      <Sheet.Handle />
      <Sheet.Container>
        <XStack justify="space-between" items="center" px="4" pt="4">
          <Text fontSize={20} fontWeight="600" color="foreground">
            Lançar
          </Text>
          <Button variant="quiet" onPress={onClose}>
            Fechar
          </Button>
        </XStack>

        <Sheet.ScrollView>
          <YStack gap="5" p="4">
            <ToggleGroup type="single" value={kind} onValueChange={changeKind} disableDeactivation>
              {KIND_OPTIONS.map((option) => (
                <ToggleGroup.Item key={option.kind} value={option.kind} flex={1}>
                  <Text>{option.label}</Text>
                </ToggleGroup.Item>
              ))}
            </ToggleGroup>

            <YStack gap="2">
              <Controller
                control={form.control}
                name="amountCents"
                render={({ field }) => <AmountKeypad amountCents={field.value} onChange={field.onChange} />}
              />
              <FieldError message={errors.amountCents?.message} />
            </YStack>

            <YStack gap="2">
              <SectionLabel>Categoria</SectionLabel>
              {categories.isPending ? <Spinner /> : null}
              {categories.isError ? (
                <XStack gap="2" items="center" flexWrap="wrap">
                  <Text color="destructive">Não foi possível carregar as categorias.</Text>
                  <Button variant="outlined" onPress={() => categories.refetch()}>
                    Tentar de novo
                  </Button>
                </XStack>
              ) : null}
              {categories.isSuccess && visibleCategories.length === 0 ? (
                <Text color="mutedForeground">Nenhuma categoria de {KIND_LABEL[kind]} ainda.</Text>
              ) : null}
              <Controller
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <XStack gap="2" flexWrap="wrap">
                    {visibleCategories.map((category) => (
                      <Button
                        key={category.id}
                        theme={field.value === category.id ? "brand" : undefined}
                        icon={<CategoryIcon icon={category.icon} color={category.color} />}
                        onPress={() => field.onChange(category.id)}
                      >
                        {category.name}
                      </Button>
                    ))}
                  </XStack>
                )}
              />
              <FieldError message={errors.categoryId?.message} />
            </YStack>

            <YStack gap="2">
              <SectionLabel>Data</SectionLabel>
              <ToggleGroup type="single" value={dateChoice} onValueChange={changeDate} disableDeactivation>
                <ToggleGroup.Item value="today" flex={1}>
                  <Text>Hoje</Text>
                </ToggleGroup.Item>
                <ToggleGroup.Item value="yesterday" flex={1}>
                  <Text>Ontem</Text>
                </ToggleGroup.Item>
                <ToggleGroup.Item value="pick" flex={1} onPress={openPicker}>
                  <Text>{dateChoice === "pick" ? dayMonth(date) : "Escolher data"}</Text>
                </ToggleGroup.Item>
              </ToggleGroup>
              {pickerOpen ? (
                <DateTimePicker display="inline" mode="date" value={new Date(`${date}T12:00:00`)} onChange={pickDate} />
              ) : null}
            </YStack>

            <YStack gap="2">
              <SectionLabel>Observação</SectionLabel>
              <Controller
                control={form.control}
                name="note"
                render={({ field }) => (
                  <Input
                    value={field.value}
                    onChangeText={field.onChange}
                    placeholder="Observação"
                    maxLength={500}
                    fontSize={16}
                  />
                )}
              />
            </YStack>

            {amountCents > 0 && balance && tier ? (
              <XStack gap="2" items="center" flexWrap="wrap">
                <Text color="foreground">
                  Saldo em {dayMonth(date)} fica {formatBRL(balance)}
                </Text>
                <XStack bg={TIER_COLORS[tier].background} rounded="full" px="2" py="1">
                  <Text fontSize={12} fontWeight="600" color={TIER_COLORS[tier].foreground}>
                    {TIER_LABEL[tier]}
                  </Text>
                </XStack>
              </XStack>
            ) : null}
          </YStack>
        </Sheet.ScrollView>

        <YStack gap="2" p="4">
          <FieldError message={submitError ?? undefined} />
          <Button
            theme="brand"
            h={48}
            disabled={saving}
            icon={saving ? <Spinner color="brandForeground" /> : undefined}
            onPress={() => onSubmit()}
          >
            Salvar
          </Button>
        </YStack>
      </Sheet.Container>
    </Sheet>
  );
};
