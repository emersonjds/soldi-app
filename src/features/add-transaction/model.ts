import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useFaturaChange } from "@/entities/bill/fatura-change";
import { useCards } from "@/entities/bill/model";
import { useCreateTransaction } from "@/entities/transaction/model";
import { problemMessage } from "@/shared/api/problem-message";
import { addDays, addMonths, monthShort, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { fromCents } from "@/shared/lib/tier";
import { useToastStore } from "@/shared/ui/undo-toast";

export const kindSchema = z.enum(["income", "bill", "daily"]);

export const everySchema = z.enum(["month", "week", "year", "day"]);

export type Every = z.infer<typeof everySchema>;

export type SeriesMode = "none" | "repeat" | "installments";

/** R9 (soldi-api `installmentAmounts`): each parcel truncated to cents, the last takes the rest. */
export const installmentCents = (totalCents: number, count: number) => {
  const each = Math.floor(totalCents / count);
  return { each, last: totalCents - each * (count - 1) };
};

const dayShort = (date: string) => `${Number(date.slice(8, 10))} ${monthShort(date.slice(0, 7))}`;

/** Where a series of `count` entries from `date` ends; a month-end clamp never changes the month. */
export const seriesEnd = (every: Every, date: string, count: number) => {
  if (every === "week") return dayShort(addDays(date, 7 * (count - 1)));
  if (every === "day") return dayShort(addDays(date, count - 1));
  if (every === "year") return String(Math.min(2100, Number(date.slice(0, 4)) + count - 1));
  return monthShort(addMonths(date.slice(0, 7), count - 1));
};

/** The API keeps a series up to 2100 (`within2100`); only a yearly one reaches it within 60 entries. */
export const maxCount = (every: Every, date: string) =>
  every === "year" ? Math.min(60, 2101 - Number(date.slice(0, 4))) : 60;

type SeriesValues = { mode: SeriesMode; every: Every; count: number; amountCents: number; date: string };

/** `12× R$ 39,90 · até out 2027` | `10× R$ 100,00 (última R$ 100,01)`. */
export const seriesHelper = ({ mode, every, count, amountCents, date }: SeriesValues) => {
  if (mode === "none") return null;
  const money = (value: number) => formatBRL(fromCents(value));
  if (mode === "repeat") return `${count}× ${money(amountCents)} · até ${seriesEnd(every, date, count)}`;
  const { each, last } = installmentCents(amountCents, count);
  return `${count}× ${money(each)}${last === each ? "" : ` (última ${money(last)})`}`;
};

const addTransactionSchema = z
  .object({
    kind: kindSchema,
    amountCents: z.number().int().positive("Informe um valor"),
    categoryId: z.string().min(1, "Escolha uma categoria"),
    date: z.string(),
    note: z.string().max(500),
    mode: z.enum(["none", "repeat", "installments"]),
    every: everySchema,
    count: z.number().int().min(2).max(60),
    cardId: z.string(),
  })
  .refine((values) => values.mode !== "installments" || installmentCents(values.amountCents, values.count).each > 0, {
    path: ["amountCents"],
    message: "Cada parcela precisa de pelo menos R$ 0,01.",
  })
  .refine((values) => values.mode !== "repeat" || values.count <= maxCount(values.every, values.date), {
    path: ["count"],
    message: "A repetição vai até 2100.",
  });

export type AddTransactionValues = z.infer<typeof addTransactionSchema>;

/** The card being registered from the draft; no id is known until the card list has it. */
export const NEW_CARD = "new";

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

export const useAddTransactionForm = (onDone: () => void, initialCardId = "") => {
  const cards = useCards();
  const createTransaction = useCreateTransaction();
  const { joined: announceFatura } = useFaturaChange();
  const showToast = useToastStore((state) => state.show);
  const saving = useRef(false);
  const form = useForm<AddTransactionValues>({
    resolver: zodResolver(addTransactionSchema),
    defaultValues: {
      kind: "daily",
      amountCents: 0,
      categoryId: "",
      date: todayISO(),
      note: "",
      mode: "none",
      every: "month",
      count: 2,
      cardId: initialCardId,
    },
  });

  /** The picked card, or Saldo ("") once the card list shows it is not one of the user's. */
  const payingCardId = (cardId: string) => {
    const active = cards.data?.filter((card) => card.active);
    if (cardId === NEW_CARD) return active?.length === 1 ? active[0].id : "";
    return !active || active.some((card) => card.id === cardId) ? cardId : "";
  };

  const onSubmit = () =>
    form.handleSubmit(async (values) => {
      if (saving.current) return;
      saving.current = true;
      const cardId = payingCardId(values.cardId);
      await createTransaction
        .mutateAsync({
          amount: fromCents(values.amountCents),
          category_id: values.categoryId,
          kind: values.kind,
          date: values.date,
          note: values.note || null,
          ...(values.mode === "repeat" && { repeat_months: values.count, repeat_every: values.every }),
          // The API splits `amount` as the total (R9).
          ...(values.mode === "installments" && { installments: values.count }),
          // A card holds Diário spends only (D28).
          ...(values.kind === "daily" && cardId && { card_id: cardId }),
        })
        .then(
          (created) => {
            onDone();
            if (values.mode === "none") void announceFatura(created);
            else showToast({ message: `${values.count} lançamentos criados` });
          },
          () => undefined,
        )
        .finally(() => {
          saving.current = false;
        });
    })();

  const submitError = createTransaction.error ? problemMessage(createTransaction.error, SAVE_FAILED) : null;

  return { form, onSubmit, createTransaction, submitError, payingCardId };
};
