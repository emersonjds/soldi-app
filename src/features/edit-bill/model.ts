import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { type Bill, useCreateBill, useDeleteBill, useUpdateBill } from "@/entities/bill/model";
import { firstMonth, installmentOf, lastMonthOf } from "@/entities/bill/plan";
import { problemMessage } from "@/shared/api/problem-message";
import { todayISO } from "@/shared/lib/date";
import { cents, fromCents } from "@/shared/lib/tier";
import { setPending, useToastStore } from "@/shared/ui/undo-toast";

const isDueDay = (text: string) => /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= 31;

const editBillSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome").max(100),
  amountCents: z.number().int().positive("Informe um valor"),
  dueDay: z.string().refine(isDueDay, "Escolha um dia de 1 a 31"),
  categoryId: z.string().min(1, "Escolha uma categoria"),
  variable: z.boolean(),
  parcelado: z.boolean(),
  installments: z.number().int().min(2).max(60),
  current: z.number().int().min(1),
});

export type EditBillValues = z.infer<typeof editBillSchema>;

export const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

const DELETE_FAILED = "Não foi possível excluir a conta fixa.";

/** The `last_month` of `installments` parcelas with `current` the next one due; null until the due day is valid. */
export const endMonthOf = (dueDay: string, installments: number, current: number) =>
  isDueDay(dueDay) ? lastMonthOf(todayISO(), Number(dueDay), installments, current - 1) : null;

/** The parcela the bill's next due date pays; 1 when it has no plan or the plan already ended. */
const currentOf = (bill?: Bill) => {
  if (!bill?.installments || !bill.last_month) return 1;
  return installmentOf(firstMonth(todayISO(), bill.due_day), bill.last_month, bill.installments) ?? 1;
};

const firstParam = (value: unknown) => (Array.isArray(value) ? value[0] : value);

const routeParam = (valid: z.ZodType<string>) => z.preprocess(firstParam, valid.optional()).catch(undefined);

const billPrefillSchema = z.object({
  amount: routeParam(z.string().regex(/^\d+\.\d{2}$/)),
  categoryId: routeParam(z.guid()),
});

/** Lançar's "Transformar em conta fixa" hands over its amount and category. */
export type BillPrefill = { amount?: string; categoryId?: string };

/** Route params are user-editable deep links: anything off-shape is dropped, never thrown. */
export const parseBillPrefill = (params: Record<string, string | string[] | undefined>): BillPrefill =>
  billPrefillSchema.parse(params);

const defaultsOf = (bill?: Bill, prefill?: BillPrefill): EditBillValues => ({
  name: bill?.name ?? "",
  amountCents: cents(bill?.amount || prefill?.amount || "0"),
  dueDay: bill ? String(bill.due_day) : "",
  categoryId: bill?.category_id ?? prefill?.categoryId ?? "",
  variable: bill?.variable ?? false,
  parcelado: bill?.installments != null,
  installments: bill?.installments ?? 12,
  current: currentOf(bill),
});

/** D46: a new or changed plan sends both fields, a dropped one both `null`, an untouched one neither. */
const planOf = (values: EditBillValues, bill?: Bill) => {
  if (!values.parcelado) return bill?.installments == null ? {} : { installments: null, last_month: null };
  const initial = defaultsOf(bill);
  const touched = values.installments !== initial.installments || values.current !== initial.current;
  if (bill?.installments != null && !touched) return {};
  return {
    installments: values.installments,
    last_month: endMonthOf(values.dueDay, values.installments, values.current),
  };
};

export const useEditBillForm = (
  bill: Bill | undefined,
  onDone: () => void,
  prefill?: BillPrefill,
  onCreated = onDone,
) => {
  const createBill = useCreateBill();
  const updateBill = useUpdateBill();
  const showToast = useToastStore((state) => state.show);
  const deleteBill = useDeleteBill(undefined, (error) =>
    showToast({ message: problemMessage(error, DELETE_FAILED), tone: "error" }),
  );
  const saving = useRef(false);
  const form = useForm<EditBillValues>({
    resolver: zodResolver(editBillSchema),
    defaultValues: defaultsOf(bill, prefill),
  });

  const onSubmit = () =>
    form.handleSubmit(async (values) => {
      if (saving.current) return;
      saving.current = true;
      const fields = {
        name: values.name,
        amount: fromCents(values.amountCents),
        due_day: Number(values.dueDay),
        category_id: values.categoryId,
        ...(values.variable !== (bill?.variable ?? false) && { variable: values.variable }),
        ...planOf(values, bill),
      };
      await (bill ? updateBill.mutateAsync({ id: bill.id, ...fields }) : createBill.mutateAsync(fields))
        .then(bill ? onDone : onCreated, () => undefined)
        .finally(() => {
          saving.current = false;
        });
    })();

  const setActive = (id: string, active: boolean) => updateBill.mutate({ id, active }, { onSuccess: onDone });

  // ponytail: no unarchive endpoint, so the DELETE waits for the toast; the app killed inside those 5 s keeps the bill.
  const onDelete = (id: string) => {
    setPending([id], true);
    showToast({
      message: "Conta fixa excluída",
      onUndo: () => setPending([id], false),
      onExpire: () => deleteBill.mutate(id),
    });
    onDone();
  };

  const pending = form.formState.isSubmitting || createBill.isPending || updateBill.isPending;
  const saveError = createBill.error ?? updateBill.error;
  const submitError = saveError ? problemMessage(saveError, SAVE_FAILED) : null;

  return { form, onSubmit, setActive, onDelete, pending, submitError };
};
