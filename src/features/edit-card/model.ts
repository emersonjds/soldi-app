import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { type Card, useCreateBill, useDeleteBill, useUpdateBill } from "@/entities/bill/model";
import { problemMessage } from "@/shared/api/problem-message";

const isDay = (text: string) => /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= 31;
const DAY_MESSAGE = "Escolha um dia de 1 a 31";

const editCardSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome").max(100),
  closingDay: z.string().refine(isDay, DAY_MESSAGE),
  dueDay: z.string().refine(isDay, DAY_MESSAGE),
});

type EditCardValues = z.infer<typeof editCardSchema>;

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

/** A card is a bill with a closing day and no amount; without `category_id` the API files it under the card group. */
export const useEditCardForm = (
  card: Card | undefined,
  onDone: () => void,
  onDeleted: () => void,
  onCreated = onDone,
) => {
  const createBill = useCreateBill();
  const updateBill = useUpdateBill();
  const deleteBill = useDeleteBill(onDeleted);
  const saving = useRef(false);
  const form = useForm<EditCardValues>({
    resolver: zodResolver(editCardSchema),
    defaultValues: {
      name: card?.name ?? "",
      closingDay: card ? String(card.closing_day) : "",
      dueDay: card ? String(card.due_day) : "",
    },
  });

  const onSubmit = () =>
    form.handleSubmit(async (values) => {
      if (saving.current) return;
      saving.current = true;
      const fields = { name: values.name, closing_day: Number(values.closingDay), due_day: Number(values.dueDay) };
      await (card ? updateBill.mutateAsync({ id: card.id, ...fields }) : createBill.mutateAsync(fields))
        .then(card ? onDone : onCreated, () => undefined)
        .finally(() => {
          saving.current = false;
        });
    })();

  const remove = (id: string) => deleteBill.mutate(id);

  const pending = form.formState.isSubmitting || createBill.isPending || updateBill.isPending || deleteBill.isPending;
  const error = createBill.error ?? updateBill.error ?? deleteBill.error;
  const submitError = error ? problemMessage(error, SAVE_FAILED) : null;

  return { form, onSubmit, remove, pending, submitError };
};
