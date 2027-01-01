import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { REMOVE_FAILED } from "@/entities/bill/change-month";
import { dayIn } from "@/entities/bill/fatura";
import { useFaturaChange } from "@/entities/bill/fatura-change";
import { askMonth, type PaymentKind, paymentRefusal } from "@/entities/bill/month-question";
import { billsQuery, faturaQuery } from "@/entities/bill/queries";
import { scheduleReplan } from "@/entities/bill/reminder-service";
import { useMonth } from "@/entities/month/model";
import { useSettings } from "@/entities/settings/model";
import {
  hideTransactions,
  unhideTransactions,
  useDeleteTransaction,
  useUpdateTransaction,
} from "@/entities/transaction/model";
import { ApiError, type Schemas } from "@/shared/api/client";
import { problemMessage } from "@/shared/api/problem-message";
import { addMonths, monthName, nearMonth, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents } from "@/shared/lib/tier";
import { useToastStore } from "@/shared/ui/undo-toast";

const editTransactionSchema = z.object({
  amountCents: z.number().int().positive("Informe um valor"),
  categoryId: z.string().min(1, "Escolha uma categoria"),
  date: z.string(),
  note: z.string().max(500),
  scope: z.enum(["this", "following", "all"]),
  months: z.number().int(),
  cardId: z.string(),
});

export type EditTransactionValues = z.infer<typeof editTransactionSchema>;

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";
const GONE = "Lançamento não encontrado. Ele pode ter sido apagado.";
const DELETE_FAILED = "Não foi possível excluir. Tente de novo.";
const PAYMENT_DELETE_FAILED = "Não foi possível excluir o lançamento.";

const messageOf = (error: Error) =>
  error instanceof ApiError && error.status === 404 ? GONE : problemMessage(error, SAVE_FAILED);

/** How many entries a scope reaches: this one, this and the later ones, or the whole series. */
export const reachCount = (series: Schemas["TransactionSeries"] | null | undefined, scope: Schemas["Scope"]) => {
  if (!series || scope === "this") return 1;
  return scope === "all" ? series.total : series.total - series.position + 1;
};

const mondayOf = (date: string) => {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
};

/**
 * soldi-api's `checkMove`: a series moves only inside this entry's ISO week (weekly) or month (monthly, yearly),
 * a daily one never; a date outside that edits only this entry.
 */
export const scopeLocked = (transaction: Schemas["Transaction"], date: string) => {
  const every = transaction.series?.every;
  if (!every || date === transaction.date) return false;
  if (every === "week") return mondayOf(date) !== mondayOf(transaction.date);
  return every === "day" || date.slice(0, 7) !== transaction.date.slice(0, 7);
};

/** D72: before its day a fatura is only unpaid again; from it on, the amount joins the next one. */
const removalOf = (amountCents: number, bill: Schemas["Bill"], month: string) => {
  const mes = monthName(month);
  if (bill.closing_day == null)
    return { label: `Excluir só de ${mes}`, message: `${bill.name} saiu de ${mes}`, failure: REMOVE_FAILED };
  const ahead = dayIn(month, bill.due_day) > todayISO();
  const moved = `${formatBRL(fromCents(amountCents))} passou para a fatura de ${monthName(addMonths(month, 1))}`;
  return {
    label: "Excluir lançamento",
    message: ahead ? "Pagamento desfeito" : moved,
    failure: PAYMENT_DELETE_FAILED,
  };
};

const haptic = (type: Haptics.NotificationFeedbackType) => void Haptics.notificationAsync(type).catch(() => undefined);

/** D69: the month a bill's payment settles once dated `date`; an entry that pays no bill has none. */
const usePaidMonth = (transaction: Schemas["Transaction"], date: string) => {
  const [chosen, setChosen] = useState<string>();
  const stored = (transaction.recurring_bill_id && transaction.bill_month) || undefined;
  const dateMonth = date.slice(0, 7);
  const elsewhere = stored !== undefined && dateMonth !== stored && !transaction.date.startsWith(dateMonth);
  const bills = useQuery({ ...billsQuery, enabled: stored !== undefined });
  const otherMonth = useMonth(dateMonth, elsewhere);
  const waiting = elsewhere && (bills.isPending || otherMonth.isPending);
  const bill = bills.data?.find(({ id }) => id === transaction.recurring_bill_id);
  const question =
    elsewhere && bill
      ? askMonth({
          mode: "edit",
          dueDate: dayIn(stored, bill.due_day),
          date,
          other: otherMonth.data?.bills_of_month.find(
            (row) => row.bill_id === bill.id && row.due_date.startsWith(dateMonth),
          ),
          chosen,
        })
      : null;
  const month = question?.month ?? stored;
  const isFatura = bill ? bill.closing_day != null : transaction.category.is_card_group;
  const kind: PaymentKind = isFatura ? "fatura" : "conta";
  const named = !bills.isPending && !waiting && (question !== null || month !== dateMonth);
  // An archived bill is no longer listed.
  const fatura = useQuery({
    ...faturaQuery(stored ?? "", bill?.id ?? ""),
    enabled: stored !== undefined && bill?.closing_day != null,
  });
  const paidCents = cents(transaction.amount);
  const removedCents = fatura.data ? Math.min(paidCents, cents(fatura.data.total)) : paidCents;
  const removal = stored && bill ? removalOf(removedCents, bill, stored) : undefined;
  return { kind, question, month, waiting, noteMonth: named ? month : undefined, choose: setChosen, removal };
};

export const useEditTransactionForm = (transaction: Schemas["Transaction"], onDone: () => void) => {
  const updateTransaction = useUpdateTransaction();
  const queryClient = useQueryClient();
  const { changed: announceFatura } = useFaturaChange();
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
      cardId: transaction.card_id ?? "",
    },
  });

  const openingDate = useSettings().data?.opening_date;
  const paid = usePaidMonth(transaction, useWatch({ control: form.control, name: "date" }));
  const { removal } = paid;
  const deleteTransaction = useDeleteTransaction((error) => {
    haptic(Haptics.NotificationFeedbackType.Error);
    showToast({ message: problemMessage(error, removal?.failure ?? DELETE_FAILED), tone: "error" });
  });

  const onSubmit = () =>
    form.handleSubmit(async (values) => {
      if (saving.current) return;
      saving.current = true;
      const scope = scopeLocked(transaction, values.date) ? "this" : values.scope;
      const resized = transaction.series != null && values.months !== transaction.series.total;
      const moved = scope !== "this" && values.date !== transaction.date;
      const cardId = values.cardId || null;
      await updateTransaction
        .mutateAsync({
          id: transaction.id,
          scope,
          amount: fromCents(values.amountCents),
          category_id: values.categoryId,
          date: values.date,
          note: values.note || null,
          ...(paid.month && { bill_month: paid.month }),
          ...(resized && { repeat_months: values.months }),
          // Absent keeps the stored card; `null` takes it off.
          ...(cardId !== (transaction.card_id ?? null) && { card_id: cardId }),
        })
        .then(
          (saved) => {
            haptic(Haptics.NotificationFeedbackType.Success);
            let message = "Lançamento salvo";
            if (moved) message = `Série movida para o dia ${Number(values.date.slice(8, 10))}`;
            if (resized) message = `Série ajustada para ${values.months} meses`;
            showToast({ message });
            if (paid.month) scheduleReplan(queryClient);
            // The user may have closed the sheet mid-save; closing again would pop the screen below.
            if (open.current) onDone();
            void announceFatura(transaction, saved);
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
    const hidden = hideTransactions(queryClient, (row) =>
      series && scope !== "this"
        ? row.series?.id === series.id && (scope === "all" || row.date >= transaction.date)
        : row.id === transaction.id,
    );
    haptic(Haptics.NotificationFeedbackType.Warning);
    const message = count === 1 ? "Lançamento excluído" : `${count} lançamentos excluídos`;
    showToast({
      message: removal?.message ?? message,
      onUndo: () => unhideTransactions(hidden),
      onExpire: () =>
        void deleteTransaction.mutateAsync({ id: transaction.id, scope, hidden }).then(
          () => {
            if (transaction.recurring_bill_id) scheduleReplan(queryClient);
            void announceFatura(transaction);
          },
          () => undefined,
        ),
    });
    onDone();
  };

  const pending = form.formState.isSubmitting || updateTransaction.isPending;
  const { error, variables } = updateTransaction;
  const refusal =
    variables?.bill_month && variables.date
      ? paymentRefusal(error, {
          kind: paid.kind,
          month: nearMonth(variables.bill_month, variables.date),
          openingDate,
        })
      : undefined;
  const submitError = error ? (refusal ?? messageOf(error)) : null;

  return { form, onSubmit, onDelete, pending, submitError, paid, openingDate };
};
