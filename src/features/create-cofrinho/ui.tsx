import { Controller, useWatch } from "react-hook-form";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { useCategories } from "@/entities/category/model";
import { addMonths, todayISO } from "@/shared/lib/date";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { MonthSwitcher } from "@/shared/ui/month-switcher";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";

import { useCreateCofrinhoForm } from "./model";

const FieldError = ({ message }: { message?: string | null }) =>
  message ? <Text className="text-destructive">{message}</Text> : null;

const SectionLabel = ({ children }: { children: string }) => (
  <Text className="text-label-md font-semibold text-foreground">{children}</Text>
);

/** Novo cofrinho: a name, an optional goal (keypad) and an optional goal month, under the user's Economia. */
export const CreateCofrinhoSheet = ({ onClose }: { onClose: () => void }) => {
  const categories = useCategories();
  const economia = categories.data?.find(
    (category) => category.is_savings && category.kind === "bill" && category.parent_id == null,
  );
  const { form, onSubmit, pending, submitError } = useCreateCofrinhoForm(economia?.id, onClose);
  const targetCents = useWatch({ control: form.control, name: "targetCents" });
  const { errors } = form.formState;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-5 p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader title="Novo cofrinho" onClose={onClose} />
      <View className="gap-2">
        <SectionLabel>Nome</SectionLabel>
        <Controller
          control={form.control}
          name="name"
          render={({ field }) => (
            <Input
              testID="cofrinho-name"
              accessibilityLabel="Nome"
              value={field.value}
              onChangeText={field.onChange}
              maxLength={100}
              className="h-12 rounded-xl"
            />
          )}
        />
        <FieldError message={errors.name?.message} />
      </View>

      <View className="gap-2">
        <SectionLabel>Meta (opcional)</SectionLabel>
        <Controller
          control={form.control}
          name="targetCents"
          render={({ field }) => (
            <>
              <View className="border-b border-input pb-2">
                <AmountDisplay amountCents={targetCents} />
              </View>
              <AmountKeypad amountCents={field.value} onChange={field.onChange} />
            </>
          )}
        />
      </View>

      <View className="gap-2">
        <SectionLabel>Até quando? (opcional)</SectionLabel>
        <Controller
          control={form.control}
          name="deadlineMonth"
          render={({ field }) =>
            field.value ? (
              <View className="flex-row flex-wrap items-center gap-2">
                <MonthSwitcher month={field.value} onChange={field.onChange} />
                <Button variant="ghost" className="h-11" onPress={() => field.onChange("")}>
                  <Text>Sem prazo</Text>
                </Button>
              </View>
            ) : (
              <Button
                variant="outline"
                className="h-11 self-start rounded-xl"
                onPress={() => field.onChange(addMonths(todayISO().slice(0, 7), 12))}
              >
                <Text>Escolher mês</Text>
              </Button>
            )
          }
        />
        <FieldError message={errors.deadlineMonth?.message} />
      </View>

      {categories.isError ? (
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="text-destructive">Não foi possível carregar as categorias.</Text>
          <Button variant="outline" className="h-11" onPress={() => categories.refetch()}>
            <Text>Tentar de novo</Text>
          </Button>
        </View>
      ) : null}
      <FieldError message={submitError} />
      <Button
        className="h-13 rounded-[14px] bg-brand active:bg-brand-hover"
        testID="create-cofrinho-submit"
        disabled={pending || !economia}
        onPress={() => onSubmit()}
      >
        {pending ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
        <Text className="text-base leading-6 font-semibold text-brand-foreground">Criar</Text>
      </Button>
    </ScrollView>
  );
};
