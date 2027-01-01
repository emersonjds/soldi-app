import { useRef } from "react";

import { problemMessage } from "@/shared/api/problem-message";
import { monthName, todayISO } from "@/shared/lib/date";
import { useToastStore } from "@/shared/ui/undo-toast";

import { type BillOfMonth, type MonthState, monthStateOf, useBills, useSetBillMonth } from "./model";

const MONTH_FAILED = "Não foi possível mudar este mês. Tente de novo.";
export const REMOVE_FAILED = "Não foi possível excluir deste mês. Tente de novo.";
const PUT_BACK_FAILED = "Não foi possível colocar de volta. Tente de novo.";
const UNDO_FAILED = "Não foi possível desfazer. Tente de novo.";

/**
 * Sends one month's own state (D56) once, closes the sheet that asked and offers Desfazer, which sends the state it
 * replaced, refetch or not.
 */
export const useChangeMonth = (row: BillOfMonth, onClose: () => void) => {
  const showToast = useToastStore((state) => state.show);
  const sent = useRef<boolean>(false);
  const target = { billId: row.bill_id, month: row.due_date.slice(0, 7) };
  const mes = monthName(target.month);
  const own = monthStateOf(row).amount;
  const normal = useBills().data?.find((bill) => bill.id === row.bill_id)?.amount ?? undefined;
  const setMonth = useSetBillMonth(target, (error, { failure = MONTH_FAILED }) =>
    showToast({ message: problemMessage(error, failure), tone: "error" }),
  );
  const restore = () => setMonth.mutate({ ...target, normal, ...monthStateOf(row), failure: UNDO_FAILED });
  const change = (next: MonthState, message: string, failure?: string, undoable = true) => {
    if (sent.current) return;
    sent.current = true;
    onClose();
    setMonth.mutate({ ...target, normal, ...next, failure });
    showToast({ message, onUndo: undoable ? restore : undefined });
  };
  return {
    normal,
    isPending: setMonth.isPending,
    change,
    remove: () =>
      change(
        { amount: own, skipped: true },
        `${row.installment ? `Parcela ${row.installment}` : row.name} saiu de ${mes}`,
        REMOVE_FAILED,
      ),
    // On its due day the conta settles at once, and the API takes no month of a settled one.
    putBack: () =>
      change(
        { amount: own, skipped: false },
        `${row.name} voltou para ${mes}`,
        PUT_BACK_FAILED,
        row.due_date > todayISO(),
      ),
  };
};
