import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { useUpdateSettings } from "@/entities/settings/model";
import type { Schemas } from "@/shared/api/client";
import { problemMessage } from "@/shared/api/problem-message";
import { cents, fromCents, type TierBounds } from "@/shared/lib/tier";
import { useToastStore } from "@/shared/ui/undo-toast";

export const BOUNDS = ["tier_red", "tier_zero", "tier_yellow", "tier_green"] as const;
export const ORDER_ERROR = "Cada faixa precisa ser maior que a anterior.";
const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

const FIELDS = [...BOUNDS, "opening_balance"] as const;
export type ThermometerField = (typeof FIELDS)[number];
type ThermometerValues = Record<ThermometerField, number>;

/** soldi-api's rule: each bound above the one below it; the error names the upper of the first pair out of order. */
const outOfOrder = (values: ThermometerValues) =>
  BOUNDS.find((bound, index) => index > 0 && values[bound] <= values[BOUNDS[index - 1]]);

const thermometerSchema = z
  .object({
    tier_red: z.number().int(),
    tier_zero: z.number().int(),
    tier_yellow: z.number().int(),
    tier_green: z.number().int(),
    opening_balance: z.number().int(),
  })
  .superRefine((values, context) => {
    const bound = outOfOrder(values);
    if (bound) context.addIssue({ code: "custom", path: [bound], message: ORDER_ERROR });
  });

const valuesOf = (settings: Schemas["Settings"]): ThermometerValues => ({
  tier_red: cents(settings.tier_red),
  tier_zero: cents(settings.tier_zero),
  tier_yellow: cents(settings.tier_yellow),
  tier_green: cents(settings.tier_green),
  opening_balance: cents(settings.opening_balance),
});

const decimalsOf = (values: ThermometerValues) => ({
  tier_red: fromCents(values.tier_red),
  tier_zero: fromCents(values.tier_zero),
  tier_yellow: fromCents(values.tier_yellow),
  tier_green: fromCents(values.tier_green),
  opening_balance: fromCents(values.opening_balance),
});

export const useThermometerForm = (settings: Schemas["Settings"]) => {
  const updateSettings = useUpdateSettings();
  const form = useForm<ThermometerValues>({
    resolver: zodResolver(thermometerSchema),
    defaultValues: valuesOf(settings),
  });
  const [tier_red, tier_zero, tier_yellow, tier_green, opening_balance] = useWatch({
    control: form.control,
    name: FIELDS,
  });
  const values = { tier_red, tier_zero, tier_yellow, tier_green, opening_balance };

  const onSubmit = form.handleSubmit(async (submitted) => {
    try {
      form.reset(valuesOf(await updateSettings.mutateAsync(decimalsOf(submitted))));
      useToastStore.getState().show({ message: "Faixas salvas" });
    } catch (error) {
      useToastStore.getState().show({ message: problemMessage(error, SAVE_FAILED), tone: "error" });
    }
  });

  const setValue = (field: ThermometerField, amountCents: number) =>
    form.setValue(field, amountCents, { shouldDirty: true });

  const previewBounds: TierBounds = decimalsOf(values);
  return {
    form,
    values,
    setValue,
    previewBounds,
    orderError: outOfOrder(values),
    dirty: form.formState.isDirty,
    pending: updateSettings.isPending,
    onSubmit,
  };
};
