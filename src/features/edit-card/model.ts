import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { type Card, useCreateBill, useDeleteBill, useUpdateBill } from "@/entities/bill/model";
import { useFeature } from "@/entities/session/model";
import { problemMessage } from "@/shared/api/problem-message";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents, fromCents } from "@/shared/lib/tier";

const isDay = (text: string) => /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= 31;
const DAY_MESSAGE = "Escolha um dia de 1 a 31";

const editCardSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome").max(100),
  closingDay: z.string().refine(isDay, DAY_MESSAGE),
  dueDay: z.string().refine(isDay, DAY_MESSAGE),
  limitCents: z.number().int(),
  network: z.enum(["visa", "mastercard", "elo", "amex", "hipercard"]).nullable(),
});

type EditCardValues = z.infer<typeof editCardSchema>;

/** The API keeps a limit as NUMERIC(12,2). */
const MAX_LIMIT_DIGITS = 12;

/** Digits fill from the cents: `500000` reads `5.000,00`. */
export const limitText = (limitCents: number) =>
  limitCents === 0 ? "" : formatBRL(fromCents(limitCents)).replace(/^\D+/, "");

export const typedLimitCents = (text: string) =>
  Number(text.replace(/\D/g, "").replace(/^0+/, "").slice(0, MAX_LIMIT_DIGITS));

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
  const hasCardsMenu = useFeature("cards");
  const saving = useRef(false);
  const form = useForm<EditCardValues>({
    resolver: zodResolver(editCardSchema),
    defaultValues: {
      name: card?.name ?? "",
      closingDay: card ? String(card.closing_day) : "",
      dueDay: card ? String(card.due_day) : "",
      limitCents: cents(card?.credit_limit ?? "0.00"),
      network: card?.network ?? null,
    },
  });

  const onSubmit = () =>
    form.handleSubmit(async (values) => {
      if (saving.current) return;
      saving.current = true;
      const limitChanged = !card || values.limitCents !== form.formState.defaultValues?.limitCents;
      const networkChanged = !card || values.network !== form.formState.defaultValues?.network;
      const fields = {
        name: values.name,
        closing_day: Number(values.closingDay),
        due_day: Number(values.dueDay),
        ...(hasCardsMenu &&
          limitChanged && { credit_limit: values.limitCents > 0 ? fromCents(values.limitCents) : null }),
        ...(hasCardsMenu && networkChanged && { network: values.network }),
      };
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

  return { form, onSubmit, remove, pending, submitError, hasCardsMenu };
};
