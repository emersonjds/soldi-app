import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { type Bill, useBills } from "@/entities/bill/model";
import { BillLookup } from "@/entities/bill/ui";
import { useCategories } from "@/entities/category/model";
import { CategoryChips } from "@/entities/category/ui";
import { monthShort } from "@/shared/lib/date";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Stepper } from "@/shared/ui/stepper";
import { Switch } from "@/shared/ui/switch";
import { Text } from "@/shared/ui/text";

import { type BillPrefill, endMonthOf, useEditBillForm } from "./model";
import { ThisMonth } from "./this-month";

const FieldError = ({ message }: { message?: string | null }) =>
  message ? <Text className="text-destructive">{message}</Text> : null;

const SectionLabel = ({ children }: { children: string }) => (
  <Text className="text-label-md font-semibold text-foreground">{children}</Text>
);

const PRIMARY = "h-13 rounded-[14px] bg-brand active:bg-brand-hover";
const PRIMARY_TEXT = "text-base leading-6 font-semibold text-brand-foreground";
const INPUT = "h-12 rounded-xl";

/** Add (no `bill`) or edit a recurring bill; an existing one can be paused, resumed or excluded. */
type EditBillSheetProps = {
  bill?: Bill;
  month?: string;
  prefill?: BillPrefill;
  onClose: () => void;
  onCreated?: () => void;
};

export const EditBillSheet = ({ bill, month, prefill, onClose, onCreated }: EditBillSheetProps) => {
  const { form, onSubmit, setActive, onDelete, pending, submitError } = useEditBillForm(
    bill,
    onClose,
    prefill,
    onCreated,
  );
  const [variable, amountCents, parcelado, installments, current, dueDay] = useWatch({
    control: form.control,
    name: ["variable", "amountCents", "parcelado", "installments", "current", "dueDay"],
  });
  const endMonth = parcelado ? endMonthOf(dueDay, installments, current) : null;
  const pausable = bill?.installments == null && !parcelado;
  const { errors } = form.formState;
  const categories = useCategories();

  const billCategories = (categories.data ?? []).filter(
    (category) =>
      category.kind === "bill" && category.parent_id == null && !category.is_card_group && !category.is_savings,
  );

  const [confirmingPause, setConfirmingPause] = useState(false);

  // react-native-screens resizes the first ScrollView it finds in a form sheet to the whole sheet (SOLM-82): Salvar
  // comes first, pinned under the form by flex-col-reverse.
  return (
    <View collapsable={false} className="flex-1 flex-col-reverse bg-background">
      <View className="gap-2 border-t border-border bg-background p-4 pb-8">
        <FieldError message={submitError} />
        <Button className={PRIMARY} disabled={pending} onPress={() => onSubmit()}>
          {pending ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className={PRIMARY_TEXT}>Salvar</Text>
        </Button>
      </View>
      <ScrollView className="flex-1" contentContainerClassName="gap-5 p-4 pb-8" keyboardShouldPersistTaps="handled">
        <SheetHeader title={bill ? "Editar conta fixa" : "Nova conta fixa"} onClose={onClose} />
        {bill ? <ThisMonth bill={bill} month={month} onClose={onClose} /> : null}
        <View className="gap-2">
          <SectionLabel>Nome</SectionLabel>
          <Controller
            control={form.control}
            name="name"
            render={({ field }) => (
              <Input
                testID="bill-name"
                accessibilityLabel="Nome"
                value={field.value}
                onChangeText={field.onChange}
                maxLength={100}
                className={INPUT}
              />
            )}
          />
          <FieldError message={errors.name?.message} />
        </View>

        <View className="gap-2">
          <SectionLabel>{variable ? "Valor estimado" : "Valor mensal"}</SectionLabel>
          <Controller
            control={form.control}
            name="amountCents"
            render={({ field }) => (
              <>
                <View className="border-b border-input pb-2">
                  <AmountDisplay amountCents={amountCents} />
                </View>
                <AmountKeypad amountCents={field.value} onChange={field.onChange} />
              </>
            )}
          />
          <FieldError message={errors.amountCents?.message} />
        </View>

        <View className="gap-2">
          <SectionLabel>Categoria</SectionLabel>
          {categories.isPending ? <ActivityIndicator colorClassName="accent-brand" /> : null}
          {categories.isError ? (
            <View className="flex-row flex-wrap items-center gap-2">
              <Text className="text-destructive">Não foi possível carregar as categorias.</Text>
              <Button variant="outline" className="h-11" onPress={() => categories.refetch()}>
                <Text>Tentar de novo</Text>
              </Button>
            </View>
          ) : null}
          <Controller
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <CategoryChips categories={billCategories} selectedId={field.value} onSelect={field.onChange} />
            )}
          />
          <FieldError message={errors.categoryId?.message} />
        </View>

        <View className="gap-2">
          <SectionLabel>Dia do vencimento</SectionLabel>
          <Controller
            control={form.control}
            name="dueDay"
            render={({ field }) => (
              <Input
                testID="bill-due-day"
                accessibilityLabel="Dia do vencimento"
                value={field.value}
                onChangeText={field.onChange}
                keyboardType="number-pad"
                maxLength={2}
                className={INPUT}
              />
            )}
          />
          <FieldError message={errors.dueDay?.message} />
        </View>

        <View className="min-h-11 flex-row items-center gap-3">
          <View className="flex-1">
            <Text className="text-foreground">Valor varia todo mês</Text>
            <Text className="text-sm leading-5 text-muted-foreground">
              {variable ? "O valor fica como estimativa e você ajusta ao pagar." : "Paga sozinha no dia do vencimento."}
            </Text>
          </View>
          <Controller
            control={form.control}
            name="variable"
            render={({ field }) => (
              <Switch
                accessibilityLabel="Valor varia todo mês"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
        </View>

        <View className="min-h-11 flex-row items-center gap-3">
          <View className="flex-1">
            <Text className="text-foreground">É parcelada</Text>
            {bill?.installments != null && !parcelado ? (
              <Text className="text-sm leading-5 text-muted-foreground">
                Vira conta fixa: todo mês, sem fim. Os pagamentos feitos ficam como estão.
              </Text>
            ) : null}
          </View>
          <Controller
            control={form.control}
            name="parcelado"
            render={({ field }) => (
              <Switch accessibilityLabel="É parcelada" checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
        </View>
        {parcelado ? (
          <View className="gap-3">
            <Controller
              control={form.control}
              name="installments"
              render={({ field }) => (
                <Stepper
                  testID="bill-installments"
                  value={field.value}
                  min={2}
                  max={60}
                  decreaseLabel="Menos parcelas"
                  increaseLabel="Mais parcelas"
                  onChange={(count) => {
                    field.onChange(count);
                    if (current > count) form.setValue("current", count);
                  }}
                >
                  <Text className="text-foreground">Parcelas</Text>
                </Stepper>
              )}
            />
            <Controller
              control={form.control}
              name="current"
              render={({ field }) => (
                <Stepper
                  testID="bill-current"
                  value={field.value}
                  min={1}
                  max={installments}
                  decreaseLabel="Parcela anterior"
                  increaseLabel="Próxima parcela"
                  onChange={field.onChange}
                >
                  <Text className="text-foreground">Parcela atual</Text>
                </Stepper>
              )}
            />
            {endMonth ? (
              <Text className="text-sm leading-5 text-muted-foreground">
                {`Parcela ${current} de ${installments} · até ${monthShort(endMonth)}`}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Inline, not Alert.alert: a native alert draws above the privacy cover and the biometric lock. */}
        {bill && pausable && confirmingPause ? (
          <View className="gap-3">
            <Text className="text-base leading-6 font-semibold text-foreground">{`Pausar ${bill.name}?`}</Text>
            <Text className="text-muted-foreground">Ela deixa de entrar nos próximos meses.</Text>
            <View className="flex-row gap-3">
              <Button
                variant="outline"
                className="h-12 flex-1"
                disabled={pending}
                onPress={() => setConfirmingPause(false)}
              >
                <Text>Cancelar</Text>
              </Button>
              <Button className={`${PRIMARY} flex-1`} disabled={pending} onPress={() => setActive(bill.id, false)}>
                <Text className={PRIMARY_TEXT}>Pausar</Text>
              </Button>
            </View>
          </View>
        ) : null}
        {bill && pausable && !confirmingPause ? (
          <Button
            variant="outline"
            className="h-12"
            disabled={pending}
            onPress={() => (bill.active ? setConfirmingPause(true) : setActive(bill.id, true))}
          >
            <Text>{bill.active ? "Pausar conta" : "Retomar conta"}</Text>
          </Button>
        ) : null}
        {bill ? (
          <View>
            <Button variant="ghost" className="h-11" disabled={pending} onPress={() => onDelete(bill.id)}>
              <Text className="font-semibold text-destructive">Excluir conta de todos os meses</Text>
            </Button>
            <Text className="text-center text-sm leading-5 text-muted-foreground">
              Sai de todos os meses; os pagamentos já feitos continuam nos lançamentos.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

type EditBillByIdProps = { id: string; month?: string; onClose: () => void };

/** The edit form-sheet route's body: the bill of `id` from the bills query, its "Só em {mês}" on `month`. */
export const EditBillById = ({ id, month, onClose }: EditBillByIdProps) => {
  const bills = useBills();
  const bill = bills.data?.find((candidate) => candidate.id === id);
  return bill ? (
    <EditBillSheet bill={bill} month={month} onClose={onClose} />
  ) : (
    <BillLookup query={bills} onClose={onClose} />
  );
};
