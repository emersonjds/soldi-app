import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { ActivityIndicator, Platform, ScrollView, View } from "react-native";

import { useCategories } from "@/entities/category/model";
import { CategoryChips } from "@/entities/category/ui";
import { useMonth } from "@/entities/month/model";
import { useSettings } from "@/entities/settings/model";
import type { Schemas } from "@/shared/api/client";
import { calendarDay, dayMonth, previousDay, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents, TIER_LABEL, tierOf } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";
import { TIER_CLASS } from "@/shared/ui/tier-pill";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

import { kindSchema, useAddTransactionForm } from "./model";

const KIND_LABEL: Record<Schemas["CategoryKind"], string> = { income: "Entrada", bill: "Conta", daily: "Diário" };

const KIND_OPTIONS = (["income", "bill", "daily"] as const).map((kind) => ({ kind, label: KIND_LABEL[kind] }));

/** Brand pill switch of the Stitch Lançar frame. */
const SEGMENT = { group: "flex-row gap-1 rounded-xl bg-muted p-1", item: "h-11 flex-1 rounded-lg" } as const;
const segmentItem = (selected: boolean) => cn(SEGMENT.item, selected ? "bg-brand" : "bg-transparent");
const segmentText = (selected: boolean) =>
  cn("text-sm leading-5 font-semibold", selected ? "text-brand-foreground" : "text-foreground");

const dateChip = (selected: boolean) => cn("h-11 flex-1 rounded-full px-3", selected ? "bg-brand-soft" : "bg-muted");
const dateChipText = (selected: boolean) =>
  cn("text-sm leading-5 font-semibold", selected ? "text-brand" : "text-muted-foreground");

const FieldError = ({ message }: { message?: string }) =>
  message ? <Text className="text-destructive">{message}</Text> : null;

const SectionLabel = ({ children }: { children: string }) => (
  <Text className="text-sm leading-5 font-semibold text-muted-foreground">{children}</Text>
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

  const changeKind = (choice: string | undefined) => {
    if (!choice) return;
    const nextKind = kindSchema.parse(choice);
    form.setValue("kind", nextKind);
    // ponytail: chips list only the current kind; any kind change makes the chosen category stale
    form.setValue("categoryId", "");
  };

  const changeDate = (choice: string | undefined) => {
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
    <View className="flex-1 bg-background">
      <SheetHeader title="Lançar" onClose={onClose} />

      <ScrollView contentContainerClassName="gap-5 p-4" keyboardShouldPersistTaps="handled">
        <ToggleGroup type="single" value={kind} onValueChange={changeKind} className={SEGMENT.group}>
          {KIND_OPTIONS.map((option) => (
            <ToggleGroupItem key={option.kind} value={option.kind} className={segmentItem(kind === option.kind)}>
              <Text numberOfLines={1} className={segmentText(kind === option.kind)}>
                {option.label}
              </Text>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <View className="gap-2">
          <Controller
            control={form.control}
            name="amountCents"
            render={({ field }) => <AmountKeypad amountCents={field.value} onChange={field.onChange} />}
          />
          <FieldError message={errors.amountCents?.message} />
        </View>

        <View className="gap-2">
          <SectionLabel>Categoria</SectionLabel>
          {categories.isPending ? <ActivityIndicator colorClassName="accent-brand" /> : null}
          {categories.isError ? (
            <View className="flex-row flex-wrap items-center gap-2">
              <Text className="text-destructive">Não foi possível carregar as categorias.</Text>
              <Button variant="outline" className="h-11" onPress={() => categories.refetch()}>
                <Text>Tentar de novo</Text>
              </Button>
            </View>
          ) : null}
          {categories.isSuccess && visibleCategories.length === 0 ? (
            <Text className="text-muted-foreground">Nenhuma categoria de {KIND_LABEL[kind]} ainda.</Text>
          ) : null}
          <Controller
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <CategoryChips categories={visibleCategories} selectedId={field.value} onSelect={field.onChange} />
            )}
          />
          <FieldError message={errors.categoryId?.message} />
        </View>

        <View className="gap-2">
          <SectionLabel>Data</SectionLabel>
          <ToggleGroup type="single" value={dateChoice} onValueChange={changeDate} className="flex-row gap-2">
            <ToggleGroupItem value="today" className={dateChip(dateChoice === "today")}>
              <Text numberOfLines={1} className={dateChipText(dateChoice === "today")}>
                Hoje
              </Text>
            </ToggleGroupItem>
            <ToggleGroupItem value="yesterday" className={dateChip(dateChoice === "yesterday")}>
              <Text numberOfLines={1} className={dateChipText(dateChoice === "yesterday")}>
                Ontem
              </Text>
            </ToggleGroupItem>
            <ToggleGroupItem value="pick" className={dateChip(dateChoice === "pick")} onPress={openPicker}>
              <Text numberOfLines={1} className={dateChipText(dateChoice === "pick")}>
                {dateChoice === "pick" ? dayMonth(date) : "Escolher data"}
              </Text>
            </ToggleGroupItem>
          </ToggleGroup>
          {pickerOpen ? (
            <DateTimePicker display="inline" mode="date" value={new Date(`${date}T12:00:00`)} onChange={pickDate} />
          ) : null}
        </View>

        <View className="gap-2">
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
                className="h-12 rounded-xl"
              />
            )}
          />
        </View>

        {amountCents > 0 && balance && tier ? (
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-foreground">
              Saldo em {dayMonth(date)} fica {formatBRL(balance)}
            </Text>
            <View className={cn("rounded-full px-2 py-1", TIER_CLASS[tier].pill)}>
              <Text className={cn("text-xs leading-4 font-semibold", TIER_CLASS[tier].text)}>{TIER_LABEL[tier]}</Text>
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View className="gap-2 p-4">
        <FieldError message={submitError ?? undefined} />
        <Button
          className="h-13 rounded-[14px] bg-brand active:bg-brand-hover"
          disabled={saving}
          onPress={() => onSubmit()}
        >
          {saving ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className="text-base leading-6 font-semibold text-brand-foreground">Salvar</Text>
        </Button>
      </View>
    </View>
  );
};
