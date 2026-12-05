import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";

import { useCategories } from "@/entities/category/model";
import { useCompleteOnboarding } from "@/entities/session/model";
import type { Schemas } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";
import { fromCents } from "@/shared/lib/tier";

export const SUGGESTIONS = ["Aluguel", "Luz", "Internet", "Celular", "Academia"];

export const MAX_BILLS = 50;

/** Seed category for a suggestion without a namesake; any other bill falls back to Casa. */
const CATEGORY_OF: Record<string, string> = { Celular: "Assinaturas", Academia: "Saúde" };

const isDueDay = (text: string) => /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= 31;

const onboardingSchema = z.object({
  balanceCents: z.number().int(),
  negative: z.boolean(),
  bills: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Informe o nome").max(100, "Use até 100 caracteres."),
        amountCents: z.number().int().positive("Informe um valor"),
        dueDay: z.string().refine(isDueDay, "Escolha um dia de 1 a 31"),
        suggested: z.boolean(),
        /** The user's pick; empty follows the suggestion for the name. */
        categoryId: z.string(),
      }),
    )
    .max(MAX_BILLS, "Até 50 contas."),
});

export type OnboardingValues = z.infer<typeof onboardingSchema>;

const billCategories = (categories: Schemas["Category"][]) =>
  categories.filter((category) => category.kind === "bill" && !category.is_card_group && !category.is_savings);

const suggestedCategory = (name: string, eligible: Schemas["Category"][]) => {
  const named = (target?: string) =>
    target === undefined
      ? undefined
      : eligible.find((category) => category.name.localeCompare(target, "pt-BR", { sensitivity: "base" }) === 0);
  return (named(name) ?? named(CATEGORY_OF[name]) ?? named("Casa") ?? eligible[0])?.id;
};

export const signedCents = ({ balanceCents, negative }: OnboardingValues) => (negative ? -balanceCents : balanceCents);

/** Three steps over one form: today's balance, the bills, then the POST on "Tudo pronto!". */
export const useOnboardingForm = () => {
  const [step, setStep] = useState(0);
  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: { balanceCents: 0, negative: false, bills: [] },
  });
  const bills = useFieldArray({ control: form.control, name: "bills" });
  const categories = useCategories();
  const eligibleCategories = billCategories(categories.data ?? []);
  const categoryOf = (bill: Pick<OnboardingValues["bills"][number], "name" | "categoryId">) =>
    bill.categoryId || suggestedCategory(bill.name.trim(), eligibleCategories);
  const completeOnboarding = useCompleteOnboarding();
  const submitting = useRef(false);

  const next = async () => {
    if (step === 1 && !(await form.trigger("bills"))) return;
    setStep(step + 1);
  };

  const back = () => setStep(Math.max(step - 1, 0));

  const skipBills = () => {
    bills.replace([]);
    setStep(2);
  };

  const toggleSuggestion = (name: string) => {
    const index = bills.fields.findIndex((bill) => bill.suggested && bill.name === name);
    if (index === -1) bills.append({ name, amountCents: 0, dueDay: "", suggested: true, categoryId: "" });
    else bills.remove(index);
  };

  const addOther = () => bills.append({ name: "", amountCents: 0, dueDay: "", suggested: false, categoryId: "" });

  const finish = () => {
    if (submitting.current) return;
    submitting.current = true;
    const values = form.getValues();
    completeOnboarding.mutate(
      {
        opening_balance: fromCents(signedCents(values)),
        opening_date: todayISO(),
        bills: values.bills.map((bill) => ({
          name: bill.name.trim(),
          amount: fromCents(bill.amountCents),
          due_day: Number(bill.dueDay),
          category_id: categoryOf(bill),
        })),
      },
      {
        onSettled: () => {
          submitting.current = false;
        },
      },
    );
  };

  return {
    step,
    form,
    bills,
    categories,
    eligibleCategories,
    categoryOf,
    next,
    back,
    skipBills,
    toggleSuggestion,
    addOther,
    finish,
    completeOnboarding,
  };
};
