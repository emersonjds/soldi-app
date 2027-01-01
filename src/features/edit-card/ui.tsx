import { useState } from "react";
import { Controller } from "react-hook-form";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { CARD_NETWORKS } from "@/entities/bill/card-network";
import { type Card, useCards } from "@/entities/bill/model";
import { BillLookup } from "@/entities/bill/ui";
import { Button } from "@/shared/ui/button";
import { Chip } from "@/shared/ui/chip";
import { Input } from "@/shared/ui/input";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";

import { limitText, typedLimitCents, useEditCardForm } from "./model";

const FieldError = ({ message }: { message?: string | null }) =>
  message ? <Text className="text-destructive">{message}</Text> : null;

const SectionLabel = ({ children }: { children: string }) => (
  <Text className="text-label-md font-semibold text-foreground">{children}</Text>
);

const PRIMARY = "h-13 rounded-[14px] bg-brand active:bg-brand-hover";
const PRIMARY_TEXT = "text-base leading-6 font-semibold text-brand-foreground";
const INPUT = "h-12 rounded-xl";

const NETWORK_OPTIONS = [{ value: null, label: "Nenhuma" }, ...CARD_NETWORKS];

type EditCardSheetProps = { card?: Card; onClose: () => void; onDeleted: () => void; onCreated?: () => void };

/** Novo cartão (no `card`) or Editar cartão: name, network, closing and due days; an existing card can be deleted. */
export const EditCardSheet = ({ card, onClose, onDeleted, onCreated }: EditCardSheetProps) => {
  const { form, onSubmit, remove, pending, submitError, hasCardsMenu } = useEditCardForm(
    card,
    onClose,
    onDeleted,
    onCreated,
  );
  const { errors } = form.formState;
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const dayField = (name: "closingDay" | "dueDay", label: string) => (
    <View className="flex-1 gap-2">
      <SectionLabel>{label}</SectionLabel>
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <Input
            accessibilityLabel={label}
            value={field.value}
            onChangeText={field.onChange}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="1 a 31"
            className={INPUT}
          />
        )}
      />
      <FieldError message={errors[name]?.message} />
    </View>
  );

  // react-native-screens stretches a form sheet's scroll view over the whole sheet: header and Salvar live inside it.
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-5 p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader title={card ? "Editar cartão" : "Novo cartão"} onClose={onClose} />
      <View className="gap-2">
        <SectionLabel>Nome</SectionLabel>
        <Controller
          control={form.control}
          name="name"
          render={({ field }) => (
            <Input
              testID="card-name"
              accessibilityLabel="Nome"
              value={field.value}
              onChangeText={field.onChange}
              maxLength={100}
              placeholder="Ex: Nubank, XP, C6..."
              className={INPUT}
            />
          )}
        />
        <FieldError message={errors.name?.message} />
      </View>
      {hasCardsMenu ? (
        <View className="gap-2">
          <SectionLabel>Bandeira (opcional)</SectionLabel>
          <Controller
            control={form.control}
            name="network"
            render={({ field }) => (
              <View className="flex-row flex-wrap gap-2">
                {NETWORK_OPTIONS.map(({ value, label }) => (
                  <Chip
                    key={label}
                    label={label}
                    selected={field.value === value}
                    onPress={() => field.onChange(value)}
                  />
                ))}
              </View>
            )}
          />
        </View>
      ) : null}
      <View className="flex-row gap-4">
        {dayField("closingDay", "Dia que fecha")}
        {dayField("dueDay", "Dia que vence")}
      </View>
      {card ? (
        <Text className="text-caption text-muted-foreground">
          Vale também para compras já anotadas. Faturas que já saíram podem mudar, e o Saldo junto.
        </Text>
      ) : null}
      {hasCardsMenu ? (
        <View className="gap-2">
          <SectionLabel>Limite (opcional)</SectionLabel>
          <Controller
            control={form.control}
            name="limitCents"
            render={({ field }) => (
              <Input
                accessibilityLabel="Limite (opcional)"
                value={limitText(field.value)}
                onChangeText={(text) => field.onChange(typedLimitCents(text))}
                keyboardType="number-pad"
                placeholder="Ex.: 5.000,00"
                className={INPUT}
              />
            )}
          />
          <Text className="text-caption text-muted-foreground">Só um lembrete. O Soldi não calcula quanto sobra.</Text>
        </View>
      ) : null}

      {/* Inline, not Alert.alert: a native alert draws above the privacy cover and the biometric lock. */}
      {card && confirmingDelete ? (
        <View className="gap-3">
          <Text className="text-base leading-6 font-semibold text-foreground">{`Excluir ${card.name}?`}</Text>
          <Text className="text-muted-foreground">Faturas que faltam pagar continuam em Mês.</Text>
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="h-12 flex-1"
              disabled={pending}
              onPress={() => setConfirmingDelete(false)}
            >
              <Text>Cancelar</Text>
            </Button>
            <Button variant="destructive" className="h-12 flex-1" disabled={pending} onPress={() => remove(card.id)}>
              <Text>Excluir</Text>
            </Button>
          </View>
        </View>
      ) : null}
      {card && !confirmingDelete ? (
        <Button
          variant="ghost"
          className="h-11 self-start"
          disabled={pending}
          onPress={() => setConfirmingDelete(true)}
        >
          <Text className="text-destructive">Excluir cartão</Text>
        </Button>
      ) : null}
      <View className="gap-2">
        <FieldError message={submitError} />
        <Button className={PRIMARY} disabled={pending} onPress={() => onSubmit()}>
          {pending ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className={PRIMARY_TEXT}>Salvar</Text>
        </Button>
      </View>
    </ScrollView>
  );
};

/** The edit form-sheet route's body: the card of `id` from the bills query. */
export const EditCardById = ({ id, ...props }: { id: string; onClose: () => void; onDeleted: () => void }) => {
  const cards = useCards();
  const card = cards.data?.find((candidate) => candidate.id === id);
  return card ? <EditCardSheet card={card} {...props} /> : <BillLookup query={cards} onClose={props.onClose} />;
};
