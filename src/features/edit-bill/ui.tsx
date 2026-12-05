import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { Button, Input, Sheet, Spinner, Switch, Text, XStack, YStack } from "tamagui";

import type { Bill } from "@/entities/bill/model";
import { useCategories } from "@/entities/category/model";
import { CategoryChips } from "@/entities/category/ui";
import { AmountKeypad } from "@/shared/ui/amount-keypad";

import { useEditBillForm } from "./model";

const FieldError = ({ message }: { message?: string | null }) =>
  message ? <Text color="destructive">{message}</Text> : null;

const SectionLabel = ({ children }: { children: string }) => (
  <Text fontSize={14} fontWeight="600" color="mutedForeground">
    {children}
  </Text>
);

/** Add (no `bill`) or edit a recurring bill; an existing one can be paused or resumed. */
export const EditBillSheet = ({ bill, onClose }: { bill?: Bill; onClose: () => void }) => {
  const { form, onSubmit, setActive, pending, submitError } = useEditBillForm(bill, onClose);
  const variable = useWatch({ control: form.control, name: "variable" });
  const { errors } = form.formState;
  const categories = useCategories();

  const billCategories = (categories.data ?? []).filter(
    (category) =>
      category.kind === "bill" && category.parent_id == null && !category.is_card_group && !category.is_savings,
  );

  const [confirmingPause, setConfirmingPause] = useState(false);

  return (
    <Sheet
      open
      snapPoints={[92]}
      dismissOnSnapToBottom
      onOpenChange={(open: boolean) => {
        if (!open) onClose();
      }}
    >
      <Sheet.Overlay testID="sheet-overlay" />
      <Sheet.Handle />
      <Sheet.Container>
        <XStack justify="space-between" items="center" px="4" pt="4">
          <Text fontSize={20} fontWeight="600" color="foreground">
            {bill ? "Editar conta fixa" : "Nova conta fixa"}
          </Text>
          <Button variant="quiet" onPress={onClose}>
            Fechar
          </Button>
        </XStack>

        <Sheet.ScrollView>
          <YStack gap="5" p="4">
            <YStack gap="2">
              <SectionLabel>Nome</SectionLabel>
              <Controller
                control={form.control}
                name="name"
                render={({ field }) => (
                  <Input
                    accessibilityLabel="Nome"
                    value={field.value}
                    onChangeText={field.onChange}
                    maxLength={100}
                    fontSize={16}
                  />
                )}
              />
              <FieldError message={errors.name?.message} />
            </YStack>

            <YStack gap="2">
              <SectionLabel>{variable ? "Valor estimado" : "Valor mensal"}</SectionLabel>
              <Controller
                control={form.control}
                name="amountCents"
                render={({ field }) => <AmountKeypad amountCents={field.value} onChange={field.onChange} />}
              />
              <FieldError message={errors.amountCents?.message} />
            </YStack>

            <XStack gap="3" items="center" minH={44}>
              <YStack flex={1}>
                <Text color="foreground">Valor varia todo mês</Text>
                <Text fontSize={14} color="mutedForeground">
                  {variable
                    ? "O valor fica como estimativa e você ajusta ao pagar."
                    : "Paga sozinha no dia do vencimento."}
                </Text>
              </YStack>
              <Controller
                control={form.control}
                name="variable"
                render={({ field }) => (
                  <Switch
                    accessibilityLabel="Valor varia todo mês"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  >
                    <Switch.Thumb />
                  </Switch>
                )}
              />
            </XStack>

            <YStack gap="2">
              <SectionLabel>Dia do vencimento</SectionLabel>
              <Controller
                control={form.control}
                name="dueDay"
                render={({ field }) => (
                  <Input
                    accessibilityLabel="Dia do vencimento"
                    value={field.value}
                    onChangeText={field.onChange}
                    keyboardType="number-pad"
                    maxLength={2}
                    fontSize={16}
                  />
                )}
              />
              <FieldError message={errors.dueDay?.message} />
            </YStack>

            <YStack gap="2">
              <SectionLabel>Categoria</SectionLabel>
              {categories.isPending ? <Spinner /> : null}
              {categories.isError ? (
                <XStack gap="2" items="center" flexWrap="wrap">
                  <Text color="destructive">Não foi possível carregar as categorias.</Text>
                  <Button variant="outlined" onPress={() => categories.refetch()}>
                    Tentar de novo
                  </Button>
                </XStack>
              ) : null}
              <Controller
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <CategoryChips categories={billCategories} selectedId={field.value} onSelect={field.onChange} />
                )}
              />
              <FieldError message={errors.categoryId?.message} />
            </YStack>

            {/* Inline, not Alert.alert: a native alert draws above the privacy cover and the biometric lock. */}
            {bill && bill.installments == null && confirmingPause ? (
              <YStack gap="3">
                <Text fontSize={16} fontWeight="600" color="foreground">{`Pausar ${bill.name}?`}</Text>
                <Text color="mutedForeground">Ela deixa de entrar nos próximos meses.</Text>
                <XStack gap="3">
                  <Button
                    flex={1}
                    h={48}
                    variant="outlined"
                    disabled={pending}
                    onPress={() => setConfirmingPause(false)}
                  >
                    Cancelar
                  </Button>
                  <Button flex={1} h={48} theme="brand" disabled={pending} onPress={() => setActive(bill.id, false)}>
                    Pausar
                  </Button>
                </XStack>
              </YStack>
            ) : null}
            {bill && bill.installments == null && !confirmingPause ? (
              <Button
                variant="outlined"
                h={48}
                disabled={pending}
                onPress={() => (bill.active ? setConfirmingPause(true) : setActive(bill.id, true))}
              >
                {bill.active ? "Pausar conta" : "Retomar conta"}
              </Button>
            ) : null}
          </YStack>
        </Sheet.ScrollView>

        <YStack gap="2" p="4">
          <FieldError message={submitError} />
          <Button
            theme="brand"
            h={48}
            disabled={pending}
            icon={pending ? <Spinner color="brandForeground" /> : undefined}
            onPress={() => onSubmit()}
          >
            Salvar
          </Button>
        </YStack>
      </Sheet.Container>
    </Sheet>
  );
};
