import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { PayWith } from "@/entities/bill/ui";
import { useCategories } from "@/entities/category/model";
import { CategoryPicker, topCategories } from "@/entities/category/ui";
import { useMonth } from "@/entities/month/model";
import { useSettings } from "@/entities/settings/model";
import type { Schemas } from "@/shared/api/client";
import { dayMonth } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents, TIER_LABEL, tierOf } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { Chip } from "@/shared/ui/chip";
import { DateChips } from "@/shared/ui/date-chips";
import { Input } from "@/shared/ui/input";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Stepper } from "@/shared/ui/stepper";
import { Switch } from "@/shared/ui/switch";
import { Text } from "@/shared/ui/text";
import { TIER_CLASS } from "@/shared/ui/tier-pill";
import { SEGMENT_GROUP, segmentItem, segmentText, ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

import {
  type Every,
  everySchema,
  installmentCents,
  kindSchema,
  maxCount,
  NEW_CARD,
  type SeriesMode,
  seriesHelper,
  useAddTransactionForm,
} from "./model";

const KIND_LABEL: Record<Schemas["CategoryKind"], string> = { income: "Entrada", bill: "Conta", daily: "Diário" };

const KIND_OPTIONS = (["income", "bill", "daily"] as const).map((kind) => ({ kind, label: KIND_LABEL[kind] }));

const FieldError = ({ message }: { message?: string }) =>
  message ? <Text className="text-destructive">{message}</Text> : null;

const SectionLabel = ({ children }: { children: string }) => (
  <Text className="text-label-md font-semibold text-foreground">{children}</Text>
);

const COUNT_PRESETS = [2, 3, 6, 12];

const EVERY_LABEL: Record<Every, string> = { month: "Mensal", week: "Semanal", year: "Anual", day: "Diária" };

const SwitchRow = ({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) => (
  <View className="min-h-11 flex-row items-center justify-between gap-3">
    <Text className="text-label-md font-semibold text-foreground">{label}</Text>
    <Switch testID={`switch-${label}`} accessibilityLabel={label} checked={checked} onCheckedChange={onChange} />
  </View>
);

/** What Lançar hands to the Contas fixas add sheet. */
export type BillPrefill = { amount: string; categoryId: string };

type AddTransactionSheetProps = {
  initialCardId?: string;
  onClose: () => void;
  onConvert: (prefill: BillPrefill) => void;
};

export const AddTransactionSheet = ({ initialCardId, onClose, onConvert }: AddTransactionSheetProps) => {
  const { form, onSubmit, createTransaction, submitError, payingCardId } = useAddTransactionForm(
    onClose,
    initialCardId,
  );
  const [kind, amountCents, date, mode, every, count, pickedCardId] = useWatch({
    control: form.control,
    name: ["kind", "amountCents", "date", "mode", "every", "count", "cardId"],
  });
  const cardId = payingCardId(pickedCardId);
  const [customCount, setCustomCount] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const revealOptions = useRef(false);
  const { errors, isSubmitting } = form.formState;
  const saving = isSubmitting || createTransaction.isPending;

  const categories = useCategories();
  const month = useMonth(date.slice(0, 7));
  const settings = useSettings();

  const visibleCategories = topCategories(categories.data ?? [], kind);

  const changeKind = (choice: string | undefined) => {
    if (!choice) return;
    const nextKind = kindSchema.parse(choice);
    form.setValue("kind", nextKind);
    // ponytail: chips list only the current kind; any kind change makes the chosen category stale
    form.setValue("categoryId", "");
    form.setValue("cardId", "");
    if (nextKind === "income" && mode === "installments") form.setValue("mode", "none");
  };

  const registerCard = () => {
    if (saving) return;
    form.setValue("cardId", NEW_CARD);
    router.navigate({ pathname: "/cards/new", params: { from: "add" } });
  };

  /** Repetir and Parcelar are exclusive: one on turns the other off. */
  const switchMode = (next: SeriesMode) => (on: boolean) => {
    void Haptics.selectionAsync().catch(() => undefined);
    form.setValue("mode", on ? next : "none");
    revealOptions.current = on;
  };

  // The preview takes the first parcel, the day's own entry.
  const firstCents = mode === "installments" ? installmentCents(amountCents, count).each : amountCents;
  const helper = seriesHelper({ mode, every, count, amountCents, date });
  const countMax = mode === "repeat" ? maxCount(every, date) : 60;

  const countFields = (
    <View className="gap-2">
      <SectionLabel>{mode === "repeat" ? "Quantas vezes?" : "Quantas parcelas?"}</SectionLabel>
      <View className="flex-row flex-wrap gap-2">
        {COUNT_PRESETS.filter((preset) => preset <= countMax).map((preset) => (
          <Chip
            key={preset}
            label={`${preset}x`}
            selected={!customCount && count === preset}
            onPress={() => {
              setCustomCount(false);
              form.setValue("count", preset);
            }}
          />
        ))}
        <Chip label="Outro" selected={customCount} onPress={() => setCustomCount(true)} />
      </View>
      {customCount ? (
        <Stepper
          value={count}
          min={2}
          max={countMax}
          onChange={(value) => form.setValue("count", value)}
          decreaseLabel="Menos um"
          increaseLabel="Mais um"
          testID="series-count"
        />
      ) : null}
      {helper ? <Text className="text-caption text-muted-foreground">{helper}</Text> : null}
      <FieldError message={errors.count?.message} />
    </View>
  );

  const dayRow = month.data?.days.find((candidate) => candidate.date === date);
  // A card spend lands on its fatura's due date, never on this day's balance (D28).
  const spentCents = cardId ? 0 : firstCents;
  const signedCents = kind === "income" ? firstCents : -spentCents;
  const balance = dayRow ? fromCents(cents(dayRow.projected_balance) + signedCents) : null;
  const tier = balance && settings.data ? tierOf(balance, settings.data) : null;

  // react-native-screens resizes the first ScrollView it finds in a form sheet to the whole sheet (SOLM-82), and with
  // a sibling footer the next sheet never opens. The keypad and Salvar come first, so its search stops there.
  return (
    <View collapsable={false} className="flex-1 flex-col-reverse bg-background">
      <View className="gap-2 border-t border-border bg-background p-4 pb-8">
        <Controller
          control={form.control}
          name="amountCents"
          render={({ field }) => <AmountKeypad amountCents={field.value} onChange={field.onChange} />}
        />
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
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3 p-4"
        keyboardShouldPersistTaps="handled"
        testID="lancar-scroll"
        ref={scrollRef}
        onContentSizeChange={() => {
          if (!revealOptions.current) return;
          revealOptions.current = false;
          scrollRef.current?.scrollToEnd();
        }}
      >
        <SheetHeader title="Lançar" onClose={onClose} />
        <ToggleGroup type="single" value={kind} onValueChange={changeKind} className={SEGMENT_GROUP}>
          {KIND_OPTIONS.map((option) => (
            <ToggleGroupItem key={option.kind} value={option.kind} className={segmentItem(kind === option.kind)}>
              <Text numberOfLines={1} className={segmentText(kind === option.kind)}>
                {option.label}
              </Text>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <View className="items-center gap-1 rounded-2xl bg-muted px-3 py-2">
          <AmountDisplay amountCents={amountCents} />
          {amountCents > 0 && balance && tier ? (
            <View className="flex-row flex-wrap items-center justify-center gap-2">
              <Text className="text-caption text-muted-foreground">
                Saldo em {dayMonth(date)} fica {formatBRL(balance)}
              </Text>
              <View className={cn("rounded-full px-2 py-0.5", TIER_CLASS[tier].pill)}>
                <Text className={cn("text-label-sm", TIER_CLASS[tier].text)}>{TIER_LABEL[tier]}</Text>
              </View>
            </View>
          ) : null}
          <FieldError message={errors.amountCents?.message} />
        </View>

        <View className="gap-1">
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
              <CategoryPicker
                categories={categories.data ?? []}
                kind={kind}
                selectedId={field.value}
                onSelect={field.onChange}
              />
            )}
          />
          <FieldError message={errors.categoryId?.message} />
        </View>

        {kind === "daily" ? (
          <PayWith value={cardId} onChange={(picked) => form.setValue("cardId", picked)} onNewCard={registerCard} />
        ) : null}

        <DateChips date={date} onChange={(picked) => form.setValue("date", picked)} />

        <Controller
          control={form.control}
          name="note"
          render={({ field }) => (
            <Input
              value={field.value}
              onChangeText={field.onChange}
              placeholder="Observação"
              accessibilityLabel="Observação"
              maxLength={500}
              className="h-12 rounded-xl"
            />
          )}
        />

        <View className="gap-2">
          <SwitchRow label="Repetir" checked={mode === "repeat"} onChange={switchMode("repeat")} />
          {mode === "repeat" ? (
            <>
              <View className="flex-row flex-wrap gap-2">
                {everySchema.options.map((option) => (
                  <Chip
                    key={option}
                    label={EVERY_LABEL[option]}
                    selected={every === option}
                    onPress={() => form.setValue("every", option)}
                  />
                ))}
              </View>
              {countFields}
            </>
          ) : null}
          {kind === "income" ? null : (
            <SwitchRow label="Parcelar" checked={mode === "installments"} onChange={switchMode("installments")} />
          )}
          {mode === "installments" ? countFields : null}
          {kind === "bill" ? (
            <View className="flex-row flex-wrap items-center gap-1">
              <Text className="text-caption text-muted-foreground">Prefere uma conta fixa?</Text>
              <Chip
                variant="link"
                label="Transformar em conta fixa"
                onPress={() => onConvert({ amount: fromCents(amountCents), categoryId: form.getValues("categoryId") })}
              />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
};
