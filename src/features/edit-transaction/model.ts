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
});

export type EditTransactionValues = z.infer<typeof editTransactionSchema>;

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";
const GONE = "Lançamento não encontrado. Ele pode ter sido apagado.";

const messageOf = (error: Error) => (error instanceof ApiError && error.status === 404 ? GONE : SAVE_FAILED);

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
    },
  });

  const onSubmit = () =>
    form.handleSubmit(async (values) => {
      if (saving.current) return;
      saving.current = true;
      await updateTransaction
        .mutateAsync({
          id: transaction.id,
          scope: "this",
          amount: fromCents(values.amountCents),
          category_id: values.categoryId,
          date: values.date,
          note: values.note || null,
        })
        .then(
          () => {
            haptic(Haptics.NotificationFeedbackType.Success);
            showToast({ message: "Lançamento salvo" });
            // The user may have closed the sheet mid-save; closing again would pop the screen below.
            if (open.current) onDone();
          },
          () => haptic(Haptics.NotificationFeedbackType.Error),
        )
        .finally(() => {
          saving.current = false;
        });
    })();

  const onDelete = () => {
    const target = { id: transaction.id, scope: "this" as const };
    hideTransactions(queryClient, (row) => row.id === transaction.id);
    haptic(Haptics.NotificationFeedbackType.Warning);
    showToast({
      message: "Lançamento excluído",
      // The server still has the row: a refetch brings it back, whatever the lists did meanwhile.
      onUndo: () => void queryClient.invalidateQueries({ queryKey: ["transactions"] }),
      // ponytail: a failed deferred delete only reappears on refresh; add an error toast when the brief names one.
      onExpire: () => deleteTransaction.mutate(target),
    });
    onDone();
  };

  const pending = form.formState.isSubmitting || updateTransaction.isPending;
  const submitError = updateTransaction.error ? messageOf(updateTransaction.error) : null;

  return { form, onSubmit, onDelete, pending, submitError };
};
