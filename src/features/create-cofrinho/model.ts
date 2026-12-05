import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useCreateCofrinho } from "@/entities/cofrinho/model";
import { problemMessage } from "@/shared/api/problem-message";
import { todayISO } from "@/shared/lib/date";
import { fromCents } from "@/shared/lib/tier";

const createCofrinhoSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome").max(100),
  targetCents: z.number().int().nonnegative(),
  deadlineMonth: z
    .string()
    .refine((month) => month === "" || month >= todayISO().slice(0, 7), "Escolha este mês ou um mês futuro."),
});

export type CreateCofrinhoValues = z.infer<typeof createCofrinhoSchema>;

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

/** `2027-02` → `2027-02-28`: a goal month ends on its last day. */
const lastDayOf = (month: string) =>
  `${month}-${new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()}`;

export const useCreateCofrinhoForm = (parentId: string | undefined, onDone: () => void) => {
  const createCofrinho = useCreateCofrinho();
  const saving = useRef(false);
  const form = useForm<CreateCofrinhoValues>({
    resolver: zodResolver(createCofrinhoSchema),
    defaultValues: { name: "", targetCents: 0, deadlineMonth: "" },
  });

  const onSubmit = () =>
    form.handleSubmit(async (values) => {
      if (saving.current || !parentId) return;
      saving.current = true;
      await createCofrinho
        .mutateAsync({
          name: values.name,
          parentId,
          target: values.targetCents > 0 ? fromCents(values.targetCents) : null,
          deadline: values.deadlineMonth ? lastDayOf(values.deadlineMonth) : null,
        })
        .then(onDone, () => undefined)
        .finally(() => {
          saving.current = false;
        });
    })();

  const submitError = createCofrinho.error ? problemMessage(createCofrinho.error, SAVE_FAILED) : null;
  const pending = form.formState.isSubmitting || createCofrinho.isPending;

  return { form, onSubmit, pending, submitError };
};
