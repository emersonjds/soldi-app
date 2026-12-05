import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { hideTransactions, useDeleteTransaction, useUpdateTransaction } from "@/entities/transaction/model";
import { ApiError, type Schemas } from "@/shared/api/client";
import { cents, fromCents } from "@/shared/lib/tier";
import { useToastStore } from "@/shared/ui/undo-toast";

const editTransactionSchema = z.object({
  amountCents: z.number().int().positive("Informe um valor"),
  categoryId: z.string().min(1, "Escolha uma categoria"),
  date: z.string(),
  note: z.string().max(500),
  scope: z.enum(["this", "following", "all"]),
  months: z.number().int(),
});

export type EditTransactionValues = z.infer<typeof editTransactionSchema>;

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";
const GONE = "Lançamento não encontrado. Ele pode ter sido apagado.";

const messageOf = (error: Error) => (error instanceof ApiError && error.status === 404 ? GONE : SAVE_FAILED);

/** How many entries a scope reaches: this one, this and the later ones, or the whole series. */
export const reachCount = (series: Schemas["TransactionSeries"] | null | undefined, scope: Schemas["Scope"]) => {
  if (!series || scope === "this") return 1;
  return scope === "all" ? series.total : series.total - series.position + 1;
};

/** A daily series keeps every later member on its day (server rule): a moved day edits only this one. */
export const dayLocked = (transaction: Schemas["Transaction"], date: string) =>
  transaction.series?.every === "day" && date !== transaction.date;

const haptic = (type: Haptics.NotificationFeedbackType) => void Haptics.notificationAsync(type).catch(() => undefined);

export const useEditTransactionForm = (transaction: Schemas["Transaction"], onDone: () => void) => {
  const updateTransaction = useUpdateTransaction();
  const deleteTransaction = useDeleteTransaction();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.show);
  const saving = useRef(false);
  const open = useRef(true);
  useEffect(
    () => () => {
      open.current = false;
    },
    [],
  );

  const form = useForm<EditTransactionValues>({
    resolver: zodResolver(editTransactionSchema),
    defaultValues: {
      amountCents: cents(transaction.amount),
      categoryId: transaction.category.id,
      date: transaction.date,
      note: transaction.note ?? "",
      scope: "this",
      months: transaction.series?.total ?? 0,
    },
  });

  const onSubmit = () =>
    form.handleSubmit(async (values) => {
      if (saving.current) return;
      saving.current = true;
      const scope = dayLocked(transaction, values.date) ? "this" : values.scope;
      const resized = transaction.series != null && values.months !== transaction.series.total;
      const moved = scope !== "this" && values.date !== transaction.date;
      await updateTransaction
        .mutateAsync({
          id: transaction.id,
          scope,
          amount: fromCents(values.amountCents),
          category_id: values.categoryId,
          date: values.date,
          note: values.note || null,
          ...(resized && { repeat_months: values.months }),
        })
        .then(
          () => {
            haptic(Haptics.NotificationFeedbackType.Success);
            let message = "Lançamento salvo";
            if (moved) message = `Série movida para o dia ${Number(values.date.slice(8, 10))}`;
            if (resized) message = `Série ajustada para ${values.months} meses`;
            showToast({ message });
            // The user may have closed the sheet mid-save; closing again would pop the screen below.
            if (open.current) onDone();
          },
          () => haptic(Haptics.NotificationFeedbackType.Error),
        )
        .finally(() => {
          saving.current = false;
        });
    })();

  const onDelete = (scope: Schemas["Scope"]) => {
    const { series } = transaction;
    const count = reachCount(series, scope);
    // Same reach as the server: the series members dated from this one on (`following`) or all of them.
    hideTransactions(queryClient, (row) =>
      series && scope !== "this"
        ? row.series?.id === series.id && (scope === "all" || row.date >= transaction.date)
        : row.id === transaction.id,
    );
    haptic(Haptics.NotificationFeedbackType.Warning);
    showToast({
      message: count === 1 ? "Lançamento excluído" : `${count} lançamentos excluídos`,
      // The server still has the row: a refetch brings it back, whatever the lists did meanwhile.
      onUndo: () => void queryClient.invalidateQueries({ queryKey: ["transactions"] }),
      // ponytail: a failed deferred delete only reappears on refresh; add an error toast when the brief names one.
      onExpire: () => deleteTransaction.mutate({ id: transaction.id, scope }),
    });
    onDone();
  };

  const pending = form.formState.isSubmitting || updateTransaction.isPending;
  const submitError = updateTransaction.error ? messageOf(updateTransaction.error) : null;

  return { form, onSubmit, onDelete, pending, submitError };
};
