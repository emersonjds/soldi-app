import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { type Bill, useCreateBill, useUpdateBill } from "@/entities/bill/model";
import { cents, fromCents } from "@/shared/lib/tier";

const isDueDay = (text: string) => /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= 31;

const editBillSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome").max(100),
  amountCents: z.number().int().positive("Informe um valor"),
  dueDay: z.string().refine(isDueDay, "Escolha um dia de 1 a 31"),
  categoryId: z.string().min(1, "Escolha uma categoria"),
  variable: z.boolean(),
});

export type EditBillValues = z.infer<typeof editBillSchema>;

export const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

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
});

export const useEditBillForm = (bill: Bill | undefined, onDone: () => void, prefill?: BillPrefill) => {
  const createBill = useCreateBill();
  const updateBill = useUpdateBill();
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
      };
      await (bill ? updateBill.mutateAsync({ id: bill.id, ...fields }) : createBill.mutateAsync(fields))
        .then(onDone, () => undefined)
        .finally(() => {
          saving.current = false;
        });
    })();

  const setActive = (id: string, active: boolean) => updateBill.mutate({ id, active }, { onSuccess: onDone });

  const pending = form.formState.isSubmitting || createBill.isPending || updateBill.isPending;
  const submitError = createBill.isError || updateBill.isError ? SAVE_FAILED : null;

  return { form, onSubmit, setActive, pending, submitError };
};
