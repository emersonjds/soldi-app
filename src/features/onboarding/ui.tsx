import { Check, ChevronLeft, Plus, X } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { Controller, useWatch } from "react-hook-form";
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { problemMessage } from "@/shared/api/problem-message";
import { formatBRL } from "@/shared/lib/format-brl";
import { fromCents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { AmountDisplay, AmountKeypad } from "@/shared/ui/amount-keypad";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Input } from "@/shared/ui/input";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Text } from "@/shared/ui/text";

import { MAX_BILLS, SUGGESTIONS, signedCents, useOnboardingForm } from "./model";

const PRIMARY = "h-13 rounded-[14px] bg-brand active:bg-brand-hover";
const PRIMARY_TEXT = "text-base leading-6 font-semibold text-brand-foreground";

const FieldError = ({ message }: { message?: string }) =>
  message ? <Text className="text-body-md text-expense-text">{message}</Text> : null;

const STEP_NAMES = ["balance", "bills", "done"];

const StepDots = ({ step }: { step: number }) => (
  <View
    accessible
    accessibilityLabel={`Passo ${step + 1} de ${STEP_NAMES.length}`}
    className="flex-row items-center gap-1.5"
  >
    {STEP_NAMES.map((name, index) => (
      <View
        key={name}
        className={cn("h-2 w-2 rounded-full bg-border", index <= step && "bg-brand", index === step && "w-6")}
      />
    ))}
  </View>
);

const Heading = ({ title, subtitle }: { title: string; subtitle: string }) => (
  <View className="gap-2">
    <Text role="heading" className="text-headline-lg font-bold text-foreground">
      {title}
    </Text>
    <Text className="text-body-lg text-muted-foreground">{subtitle}</Text>
  </View>
);

const PrimaryButton = ({
  onPress,
  pending = false,
  disabled = pending,
}: {
  onPress: () => void;
  pending?: boolean;
  disabled?: boolean;
}) => (
  <Button
    accessibilityLabel="Continuar"
    accessibilityState={{ disabled }}
    disabled={disabled}
    className={PRIMARY}
    onPress={onPress}
  >
    {pending ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
    <Text className={PRIMARY_TEXT}>Continuar</Text>
  </Button>
);

const CheckBadge = () => {
  const scale = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();
  }, [scale]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <View className="size-20 items-center justify-center rounded-full bg-brand-soft">
        <Icon as={Check} size={36} className="text-brand" />
      </View>
    </Animated.View>
  );
};

type Flow = ReturnType<typeof useOnboardingForm>;

const BalanceStep = ({ form, next }: Flow) => {
  const [balanceCents, negative] = useWatch({ control: form.control, name: ["balanceCents", "negative"] });
  return (
    <View className="flex-1 gap-4 px-5 pb-4">
      <Heading title="Quanto você tem hoje?" subtitle="Some o que está na conta e na carteira. Dá para mudar depois." />
      <View className="flex-1 justify-center">
        <AmountDisplay amountCents={negative ? -balanceCents : balanceCents} />
      </View>
      <AmountKeypad
        amountCents={balanceCents}
        onChange={(amountCents) => form.setValue("balanceCents", amountCents)}
        onToggleSign={() => form.setValue("negative", !negative)}
      />
      <PrimaryButton onPress={next} />
    </View>
  );
};

const BillsStep = ({
  form,
  bills,
  categories,
  eligibleCategories,
  categoryOf,
  next,
  skipBills,
  toggleSuggestion,
  addOther,
}: Flow) => {
  const { errors } = form.formState;
  const liveBills = useWatch({ control: form.control, name: "bills" });
  const insets = useSafeAreaInsets();
  const contentInsets = { top: insets.top, bottom: insets.bottom, left: 20, right: 20 };
  const chosen = new Set(bills.fields.filter((bill) => bill.suggested).map((bill) => bill.name));
  return (
    <>
      <ScrollView className="flex-1" contentContainerClassName="gap-5 px-5 pb-4" keyboardShouldPersistTaps="handled">
        <Heading title="Suas contas fixas" subtitle="Aluguel, luz, internet… o Soldi já conta com elas no mês." />
        <View className="flex-row flex-wrap gap-2">
          {SUGGESTIONS.map((name) => (
            <Chip
              key={name}
              label={name}
              variant="suggestion"
              selected={chosen.has(name)}
              onPress={() => toggleSuggestion(name)}
            />
          ))}
        </View>
        {categories.isError ? (
          <ErrorState variant="card-inline" error={categories.error} onRetry={categories.refetch} />
        ) : null}
        {bills.fields.map((bill, index) => {
          const rowErrors = errors.bills?.[index];
          const categoryId = categoryOf(liveBills[index] ?? bill);
          const category = eligibleCategories.find((eligible) => eligible.id === categoryId);
          return (
            <Card key={bill.id} className="gap-3 p-4">
              <View className="flex-row items-center gap-2">
                {bill.suggested ? (
                  <Text className="flex-1 text-body-lg font-semibold text-foreground">{bill.name}</Text>
                ) : (
                  <Controller
                    control={form.control}
                    name={`bills.${index}.name`}
                    render={({ field }) => (
                      <Input
                        accessibilityLabel="Nome da conta"
                        placeholder="Nome da conta"
                        maxLength={100}
                        value={field.value}
                        onChangeText={field.onChange}
                        className="flex-1"
                      />
                    )}
                  />
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  accessibilityLabel={`Remover ${bill.name || "conta"}`}
                  onPress={() => bills.remove(index)}
                >
                  <Icon as={X} size={20} className="text-muted-foreground" />
                </Button>
              </View>
              <FieldError message={rowErrors?.name?.message} />
              <View className="flex-row gap-3">
                <Controller
                  control={form.control}
                  name={`bills.${index}.amountCents`}
                  render={({ field }) => (
                    <Input
                      accessibilityLabel="Valor"
                      placeholder="R$ 0,00"
                      keyboardType="number-pad"
                      value={field.value ? formatBRL(fromCents(field.value)) : ""}
                      onChangeText={(text) => field.onChange(Number(text.replace(/\D/g, "").slice(0, 10)))}
                      className="flex-1"
                    />
                  )}
                />
                <Controller
                  control={form.control}
                  name={`bills.${index}.dueDay`}
                  render={({ field }) => (
                    <Input
                      accessibilityLabel="Dia do vencimento"
                      placeholder="Dia"
                      keyboardType="number-pad"
                      maxLength={2}
                      value={field.value}
                      onChangeText={field.onChange}
                      className="w-24"
                    />
                  )}
                />
              </View>
              <FieldError message={rowErrors?.amountCents?.message} />
              <FieldError message={rowErrors?.dueDay?.message} />
              <Select
                value={category && { value: category.id, label: category.name }}
                onValueChange={(option) => form.setValue(`bills.${index}.categoryId`, option?.value ?? "")}
              >
                <SelectTrigger className="h-12 rounded-xl" accessibilityLabel={`Categoria de ${bill.name || "conta"}`}>
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent insets={contentInsets} className="w-72">
                  {eligibleCategories.map((eligible) => (
                    <SelectItem key={eligible.id} value={eligible.id} label={eligible.name} />
                  ))}
                </SelectContent>
              </Select>
            </Card>
          );
        })}
        <FieldError message={errors.bills?.root?.message ?? errors.bills?.message} />
        {bills.fields.length < MAX_BILLS ? (
          <Button
            variant="ghost"
            className="h-11 self-start px-0"
            accessibilityLabel="Adicionar outra"
            onPress={addOther}
          >
            <Icon as={Plus} size={20} className="text-brand" />
            <Text className="text-body-lg font-semibold text-brand">Adicionar outra</Text>
          </Button>
        ) : null}
      </ScrollView>
      <View className="gap-2 px-5 pb-4">
        <Button variant="ghost" className="h-11" accessibilityLabel="Pular por agora" onPress={skipBills}>
          <Text className="text-body-lg font-semibold text-muted-foreground">Pular por agora</Text>
        </Button>
        <PrimaryButton onPress={next} disabled={!categories.isSuccess} />
      </View>
    </>
  );
};

const DoneStep = ({ form, finish, completeOnboarding }: Flow) => (
  <View className="flex-1 gap-4 px-5 pb-4">
    <View className="flex-1 items-center justify-center gap-4">
      <CheckBadge />
      <Text role="heading" className="text-headline-lg font-bold text-foreground">
        Tudo pronto!
      </Text>
      <Text className="text-center text-body-lg text-muted-foreground">
        Seu saldo hoje é{" "}
        <Text className="text-body-lg font-bold text-foreground">
          {formatBRL(fromCents(signedCents(form.getValues())))}
        </Text>{" "}
        e o mês já está projetado.
      </Text>
    </View>
    {completeOnboarding.isError ? (
      <FieldError message={problemMessage(completeOnboarding.error, "Não foi possível concluir. Tente de novo.")} />
    ) : null}
    <PrimaryButton onPress={finish} pending={completeOnboarding.isPending} />
  </View>
);

const STEPS = [BalanceStep, BillsStep, DoneStep];

/** First run after Criar conta: one question per step; Android back steps back and never leaves step 1. */
export const OnboardingFlow = () => {
  const flow = useOnboardingForm();
  const { step, back } = flow;

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back]);

  const CurrentStep = STEPS[step];
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View className="h-14 flex-row items-center justify-between px-2">
          {step > 0 ? (
            <Button variant="ghost" size="icon" className="size-11" accessibilityLabel="Voltar" onPress={back}>
              <Icon as={ChevronLeft} size={24} className="text-foreground" />
            </Button>
          ) : (
            <View className="size-11" />
          )}
          <StepDots step={step} />
          <View className="size-11" />
        </View>
        <CurrentStep {...flow} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
