import { Controller, useWatch } from "react-hook-form";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { Button } from "@/shared/ui/button";
import { PasswordInput } from "@/shared/ui/password-input";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";

import { useChangePasswordForm } from "./model";

const FieldError = ({ message }: { message?: string }) =>
  message ? <Text className="text-body-md text-destructive">{message}</Text> : null;

/** Alterar senha: current and new password, both secure with the eye toggle. */
export const ChangePasswordSheet = ({ onClose }: { onClose: () => void }) => {
  const { form, onSubmit } = useChangePasswordForm(onClose);
  const [currentPassword, newPassword] = useWatch({ control: form.control, name: ["currentPassword", "newPassword"] });
  const { errors, isSubmitting } = form.formState;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-5 p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader title="Alterar senha" onClose={onClose} />
      <View className="gap-2">
        <Text className="text-label-md font-semibold text-foreground">Senha atual</Text>
        <Controller
          control={form.control}
          name="currentPassword"
          render={({ field }) => (
            <PasswordInput
              accessibilityLabel="Senha atual"
              autoComplete="current-password"
              textContentType="password"
              value={field.value}
              onChangeText={field.onChange}
            />
          )}
        />
        <FieldError message={errors.currentPassword?.message} />
      </View>
      <View className="gap-2">
        <Text className="text-label-md font-semibold text-foreground">Nova senha</Text>
        <Controller
          control={form.control}
          name="newPassword"
          render={({ field }) => (
            <PasswordInput
              accessibilityLabel="Nova senha"
              autoComplete="new-password"
              textContentType="newPassword"
              maxLength={128}
              value={field.value}
              onChangeText={field.onChange}
            />
          )}
        />
        {errors.newPassword?.message ? (
          <FieldError message={errors.newPassword.message} />
        ) : (
          <Text className="text-body-md text-muted-foreground">Pelo menos 8 caracteres</Text>
        )}
      </View>
      <View className="gap-2">
        <FieldError message={errors.root?.message} />
        <Button
          className="h-13 rounded-[14px] bg-brand active:bg-brand-hover"
          disabled={!currentPassword || !newPassword || isSubmitting}
          onPress={() => onSubmit()}
        >
          {isSubmitting ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className="text-base leading-6 font-semibold text-brand-foreground">Alterar senha</Text>
        </Button>
      </View>
    </ScrollView>
  );
};
