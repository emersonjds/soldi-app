import { Receipt } from "lucide-react-native";
import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { useCategories } from "@/entities/category/model";
import { CategoryChips } from "@/entities/category/ui";
import { useTransactions } from "@/entities/transaction/model";
import type { Schemas } from "@/shared/api/client";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { DateChips } from "@/shared/ui/date-chips";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Input } from "@/shared/ui/input";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";

import { useEditTransactionForm } from "./model";

const FieldError = ({ message }: { message?: string | null }) =>
  message ? <Text className="text-destructive">{message}</Text> : null;

const SectionLabel = ({ children }: { children: string }) => (
  <Text className="text-label-md font-semibold text-foreground">{children}</Text>
);

type EditTransactionSheetProps = { transaction: Schemas["Transaction"]; onClose: () => void };

/** Lançar's form prefilled; the kind stays, so the chips list the entry's kind plus its own category. */
export const EditTransactionSheet = ({ transaction, onClose }: EditTransactionSheetProps) => {
  const { form, onSubmit, onDelete, pending, submitError } = useEditTransactionForm(transaction, onClose);
  const [amountCents, date] = useWatch({ control: form.control, name: ["amountCents", "date"] });
  const { errors } = form.formState;
  const categories = useCategories();

  const visibleCategories = (categories.data ?? []).filter(
    (category) =>
      category.id === transaction.category.id ||
      (category.kind === transaction.kind &&
        category.parent_id == null &&
        !category.is_card_group &&
        !category.is_savings),
  );

  // react-native-screens stretches a form sheet's scroll view over the whole sheet: header and Salvar live inside it.
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-4 p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader title="Editar lançamento" onClose={onClose} />

      <View className="gap-1 border-b border-border pb-3">
        <AmountDisplay amountCents={amountCents} />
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
        <Controller
          control={form.control}
          name="categoryId"
          render={({ field }) => (
            <CategoryChips categories={visibleCategories} selectedId={field.value} onSelect={field.onChange} />
          )}
        />
        <FieldError message={errors.categoryId?.message} />
      </View>

      <View className="gap-1">
        <SectionLabel>Data</SectionLabel>
        <DateChips date={date} onChange={(picked) => form.setValue("date", picked)} />
      </View>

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

      <Controller
        control={form.control}
        name="amountCents"
        render={({ field }) => <AmountKeypad amountCents={field.value} onChange={field.onChange} />}
      />

      <View className="gap-1">
        <FieldError message={submitError} />
        <Button className="h-13 rounded-[14px] bg-brand active:bg-brand-hover" disabled={pending} onPress={onSubmit}>
          {pending ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className="text-base leading-6 font-semibold text-brand-foreground">Salvar</Text>
        </Button>
        <Button variant="ghost" className="h-11" disabled={pending} onPress={onDelete}>
          <Text className="text-base leading-6 font-semibold text-destructive">Excluir</Text>
        </Button>
      </View>
    </ScrollView>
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
  return (
    <EmptyState
      icon={Receipt}
      title="Lançamento não encontrado"
      body="Ele pode ter sido apagado."
      action={{ label: "Fechar", onPress: onClose }}
    />
  );
};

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
