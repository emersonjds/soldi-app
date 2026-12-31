import { Receipt } from "lucide-react-native";
import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { MonthQuestion, PaidMonthNote } from "@/entities/bill/month-question";
import { PayWith } from "@/entities/bill/ui";
import { useCategories } from "@/entities/category/model";
import { CategoryChips, CategoryPicker } from "@/entities/category/ui";
import { useTransactions } from "@/entities/transaction/model";
import { economiaOf, isDeposit, seriesBadge } from "@/entities/transaction/ui";
import type { Schemas } from "@/shared/api/client";
import { addMonths, LAST_DATE, monthShort } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { fromCents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { DateChips } from "@/shared/ui/date-chips";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Input } from "@/shared/ui/input";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Stepper } from "@/shared/ui/stepper";
import { Text } from "@/shared/ui/text";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

import { reachCount, scopeLocked, useEditTransactionForm } from "./model";

const FieldError = ({ message }: { message?: string | null }) =>
  message ? <Text className="text-destructive">{message}</Text> : null;

const SectionLabel = ({ children }: { children: string }) => (
  <Text className="text-label-md font-semibold text-foreground">{children}</Text>
);

const SCOPE_LABEL: Record<Schemas["Scope"], string> = {
  this: "Só este",
  following: "Este e os próximos",
  all: "Toda a série",
};

type Series = Schemas["TransactionSeries"];

type ScopeRadiosProps = {
  series: Series;
  value: Schemas["Scope"];
  onChange: (scope: Schemas["Scope"]) => void;
  locked?: boolean;
};

/** "Toda a série" only on the first member (2026-12-04 §2.1j); `locked` leaves only "Só este". */
const ScopeRadios = ({ series, value, onChange, locked = false }: ScopeRadiosProps) => {
  const scopes: Schemas["Scope"][] = series.position === 1 ? ["this", "following", "all"] : ["this", "following"];
  const choose = (choice: string | undefined) => {
    const scope = scopes.find((candidate) => candidate === choice);
    if (scope) onChange(scope);
  };
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={choose}
      accessibilityLabel="Quais lançamentos"
      className="flex-col items-stretch"
    >
      {scopes.map((scope) => (
        <ToggleGroupItem
          key={scope}
          value={scope}
          disabled={locked && scope !== "this"}
          className="h-11 w-full flex-row items-center justify-between bg-transparent px-1"
        >
          <Text className="text-body-md text-foreground">{SCOPE_LABEL[scope]}</Text>
          <View
            className={cn(
              "size-6 items-center justify-center rounded-full border-2",
              value === scope ? "border-brand" : "border-input",
            )}
          >
            {value === scope ? <View className="size-3 rounded-full bg-brand" /> : null}
          </View>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
};

const stepperHelper = (series: Series, months: number, amountCents: number) => {
  const added = months - series.total;
  if (added > 0)
    return `+${added}× ${formatBRL(fromCents(amountCents))} · até ${monthShort(addMonths(series.last_date.slice(0, 7), added))}`;
  if (added < 0) return `Remove os ${-added} últimos`;
  return null;
};

type StepperProps = { series: Series; months: number; amountCents: number; onChange: (months: number) => void };

/** Server range: 2 to 60 entries, never dropping this one or those before it. */
const SeriesStepper = ({ series, months, amountCents, onChange }: StepperProps) => {
  const helper = stepperHelper(series, months, amountCents);
  return (
    <Stepper
      value={months}
      min={Math.max(2, series.position)}
      max={60}
      onChange={onChange}
      decreaseLabel="Menos um mês"
      increaseLabel="Mais um mês"
      testID="series-months"
      className="border-t border-border pt-3"
    >
      <Text className="text-label-md font-semibold text-foreground">Meses na série</Text>
      {helper ? <Text className="text-caption text-muted-foreground">{helper}</Text> : null}
    </Stepper>
  );
};

const dateHelper = (transaction: Schemas["Transaction"], date: string, scope: Schemas["Scope"]) => {
  if (!transaction.series || date === transaction.date) return null;
  if (transaction.series.every === "day") return "Só este pode mudar de dia; os próximos ficam no mesmo dia.";
  if (scopeLocked(transaction, date))
    return "Com a série, a data só muda dentro do mesmo período. Só este lançamento será alterado.";
  if (scope === "this") return null;
  return `Os próximos também vão para o dia ${Number(date.slice(8, 10))}.`;
};

type EditTransactionSheetProps = { transaction: Schemas["Transaction"]; onClose: () => void };

const withdrawnFrom = (cofrinho: Schemas["Category"]) =>
  cofrinho.is_savings ? "Saiu da Reserva Livre" : `Saiu do cofrinho ${cofrinho.name}`;

/** Economia and its cofrinhos, which `CategoryPicker` leaves out. */
const cofrinhoCategories = (categories: Schemas["Category"][]) => {
  const economia = economiaOf(categories);
  return categories.filter(({ id, parent_id }) => economia && [id, parent_id].includes(economia.id));
};

/**
 * Lançar's form prefilled; the kind stays, so the chips list the entry's kind, a deposit's the cofrinhos too. A resgate
 * keeps its category (server rule) and names the cofrinho it left.
 */
export const EditTransactionSheet = ({ transaction, onClose }: EditTransactionSheetProps) => {
  const { form, onSubmit, onDelete, pending, submitError, paid, openingDate } = useEditTransactionForm(
    transaction,
    onClose,
  );
  const [amountCents, date, scope, months, cardId] = useWatch({
    control: form.control,
    name: ["amountCents", "date", "scope", "months", "cardId"],
  });
  const [askingScope, setAskingScope] = useState(false);
  const { series } = transaction;
  const { errors } = form.formState;
  const categories = useCategories();
  const listed = categories.data ?? [];
  const deposit = isDeposit(transaction, listed);
  const cofrinho = listed.find(({ id }) => id === transaction.cofrinho_id);

  const changeDate = (picked: string) => {
    form.setValue("date", picked);
    if (!date.startsWith(picked.slice(0, 7))) paid.choose(undefined);
  };
  const setScope = (choice: Schemas["Scope"]) => form.setValue("scope", choice);

  if (series && askingScope) {
    const count = reachCount(series, scope);
    return (
      <ScrollView className="flex-1 bg-background" contentContainerClassName="gap-4 p-4 pb-8">
        <SheetHeader title="Excluir quais?" onClose={onClose} />
        <ScopeRadios series={series} value={scope} onChange={setScope} />
        <Button variant="destructive" className="h-13 rounded-[14px]" onPress={() => onDelete(scope)}>
          <Text className="text-base leading-6 font-semibold">
            {count === 1 ? "Excluir 1 lançamento" : `Excluir ${count} lançamentos`}
          </Text>
        </Button>
        <Button variant="ghost" className="h-11" onPress={() => setAskingScope(false)}>
          <Text>Cancelar</Text>
        </Button>
      </ScrollView>
    );
  }

  const helper = dateHelper(transaction, date, scope);
  const locked = scopeLocked(transaction, date);

  // react-native-screens resizes the first ScrollView it finds in a form sheet to the whole sheet (SOLM-82): the keypad
  // and Salvar come first, pinned under the form by flex-col-reverse, same as Lançar.
  return (
    <View collapsable={false} className="flex-1 flex-col-reverse bg-background">
      <View className="gap-2 border-t border-border bg-background p-4 pb-8">
        <Controller
          control={form.control}
          name="amountCents"
          render={({ field }) => <AmountKeypad amountCents={field.value} onChange={field.onChange} />}
        />
        <FieldError message={submitError} />
        <Button
          className="h-13 rounded-[14px] bg-brand active:bg-brand-hover"
          disabled={pending || paid.waiting}
          onPress={onSubmit}
        >
          {pending || paid.waiting ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className="text-base leading-6 font-semibold text-brand-foreground">Salvar</Text>
        </Button>
      </View>
      <ScrollView className="flex-1" contentContainerClassName="gap-4 p-4 pb-8" keyboardShouldPersistTaps="handled">
        <SheetHeader title="Editar lançamento" onClose={onClose} />

        {series ? (
          <View className="gap-2 rounded-2xl border border-border bg-muted p-4">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="flex-1 text-label-md font-semibold text-foreground">
                {series.open_ended ? "Parte de uma série" : `Parte de uma série de ${series.total}`}
              </Text>
              <Badge variant="outline" className="bg-card">
                <Text>{seriesBadge(series)}</Text>
              </Badge>
            </View>
            <ScopeRadios series={series} value={locked ? "this" : scope} onChange={setScope} locked={locked} />
            {!series.open_ended && series.every === "month" ? (
              <SeriesStepper
                series={series}
                months={months}
                amountCents={amountCents}
                onChange={(count) => form.setValue("months", count)}
              />
            ) : null}
          </View>
        ) : null}

        <View className="gap-1 border-b border-border pb-3">
          {deposit ? <SectionLabel>Valor guardado</SectionLabel> : null}
          {transaction.cofrinho_id ? <SectionLabel>Valor resgatado</SectionLabel> : null}
          <AmountDisplay amountCents={amountCents} />
          <FieldError message={errors.amountCents?.message} />
        </View>

        {cofrinho ? <Text className="text-body-md text-foreground">{withdrawnFrom(cofrinho)}</Text> : null}
        {transaction.cofrinho_id ? null : (
          <View className="gap-1">
            <SectionLabel>{deposit ? "Cofrinho ou categoria" : "Categoria"}</SectionLabel>
            {categories.isPending ? <ActivityIndicator colorClassName="accent-brand" /> : null}
            {categories.isError ? (
              <View className="flex-row flex-wrap items-center gap-2">
                <Text className="text-destructive">Não foi possível carregar as categorias.</Text>
                <Button variant="outline" className="h-11" onPress={() => categories.refetch()}>
                  <Text>Tentar de novo</Text>
                </Button>
              </View>
            ) : null}
            <Controller
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <>
                  {deposit ? (
                    <CategoryChips
                      categories={cofrinhoCategories(listed)}
                      selectedId={field.value}
                      onSelect={field.onChange}
                    />
                  ) : null}
                  <CategoryPicker
                    categories={listed}
                    kind={transaction.kind}
                    selectedId={field.value}
                    onSelect={field.onChange}
                  />
                </>
              )}
            />
            <FieldError message={errors.categoryId?.message} />
          </View>
        )}

        {transaction.kind === "daily" ? (
          <PayWith value={cardId} onChange={(picked) => form.setValue("cardId", picked)} />
        ) : null}

        <View className="gap-1">
          <SectionLabel>Data</SectionLabel>
          <DateChips date={date} onChange={changeDate} min={paid.month && openingDate} max={paid.month && LAST_DATE} />
          {helper ? <Text className="text-caption text-muted-foreground">{helper}</Text> : null}
        </View>
        {paid.question ? (
          <MonthQuestion
            kind={paid.kind}
            options={paid.question.options}
            chosen={paid.question.month}
            onChoose={paid.choose}
          />
        ) : null}
        {paid.month ? <PaidMonthNote kind={paid.kind} month={paid.noteMonth} date={date} /> : null}

        <View className="gap-1">
          <SectionLabel>Observação</SectionLabel>
          <Controller
            control={form.control}
            name="note"
            render={({ field }) => (
              <Input
                value={field.value}
                onChangeText={field.onChange}
                accessibilityLabel="Observação"
                maxLength={500}
                className="h-12 rounded-xl"
              />
            )}
          />
        </View>

        <Button
          variant="ghost"
          className="h-11"
          disabled={pending}
          onPress={() => (series ? setAskingScope(true) : onDelete("this"))}
        >
          <Text className="text-base leading-6 font-semibold text-destructive">
            {paid.removal ? `Excluir só de ${paid.removal.month}` : "Excluir"}
          </Text>
        </Button>
      </ScrollView>
    </View>
  );
};

type LookupStateProps = {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  onClose: () => void;
};

const LookupState = ({ query, onClose }: LookupStateProps) => {
  if (query.isPending)
    return (
      <ActivityIndicator accessibilityLabel="Carregando lançamento" className="flex-1" colorClassName="accent-brand" />
    );
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return <TransactionNotFound onClose={onClose} />;
};

export const TransactionNotFound = ({ onClose }: { onClose: () => void }) => (
  <View className="flex-1 bg-background">
    <EmptyState
      icon={Receipt}
      title="Lançamento não encontrado"
      body="Ele pode ter sido apagado."
      action={{ label: "Fechar", onPress: onClose }}
    />
  </View>
);

type EditTransactionByIdProps = { id: string; month: string; onClose: () => void };

/** The form-sheet route's body: the entry of `id` from its month's list (the API has no GET by id). */
export const EditTransactionById = ({ id, month, onClose }: EditTransactionByIdProps) => {
  const transactions = useTransactions(month);
  const found = transactions.data?.find((candidate) => candidate.id === id);
  // Kept once seen: Excluir hides the row from the list while this sheet is still animating away.
  const [kept, keep] = useState(found);
  if (found && found !== kept) keep(found);
  const transaction = found ?? kept;
  if (transaction) return <EditTransactionSheet transaction={transaction} onClose={onClose} />;

  return (
    <View className="flex-1 bg-background">
      <LookupState query={transactions} onClose={onClose} />
    </View>
  );
};
