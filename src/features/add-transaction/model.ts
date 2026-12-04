import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useCreateTransaction } from "@/entities/transaction/model";
import { ApiError } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";
import { fromCents } from "@/shared/lib/tier";

export const kindSchema = z.enum(["income", "bill", "daily"]);

const addTransactionSchema = z.object({
  kind: kindSchema,
  amountCents: z.number().int().positive("Informe um valor"),
  categoryId: z.string().min(1, "Escolha uma categoria"),
  date: z.string(),
  note: z.string().max(500),
});

export type AddTransactionValues = z.infer<typeof addTransactionSchema>;

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

const messageOf = (error: Error) => (error instanceof ApiError && error.detail) || SAVE_FAILED;

export const useAddTransactionForm = (onDone: () => void) => {
  const createTransaction = useCreateTransaction();
  const saving = useRef(false);
  const form = useForm<AddTransactionValues>({
    resolver: zodResolver(addTransactionSchema),
    defaultValues: { kind: "daily", amountCents: 0, categoryId: "", date: todayISO(), note: "" },
  });

  const onSubmit = () =>
    form.handleSubmit(async (values) => {
      if (saving.current) return;
      saving.current = true;
      await createTransaction
        .mutateAsync({
          amount: fromCents(values.amountCents),
          category_id: values.categoryId,
          kind: values.kind,
          date: values.date,
          note: values.note || null,
        })
        .then(onDone, () => undefined)
        .finally(() => {
          saving.current = false;
        });
    })();

  const submitError = createTransaction.error ? messageOf(createTransaction.error) : null;

  return { form, onSubmit, createTransaction, submitError };
};
