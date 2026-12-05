import { Controller } from "react-hook-form";
import { View } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { PasswordInput } from "@/shared/ui/password-input";
import { Text } from "@/shared/ui/text";

import { useSignInForm } from "./model";

const failureMessage = (error: Error) => {
  if (error instanceof ApiError && error.status === 401) return "E-mail ou senha incorretos";
  if (error instanceof ApiError && error.status === 429) return "Muitas tentativas. Espere um pouco e tente de novo.";
  return "Não foi possível entrar. Tente de novo.";
};

export const SignInForm = () => {
  const { form, onSubmit, signIn } = useSignInForm();
  const submitLabel = signIn.isPending ? "Entrando…" : "Entrar";

  return (
    <View className="gap-4">
      <Controller
        control={form.control}
        name="email"
        render={({ field, fieldState }) => (
          <View className="gap-2">
            <Text className="text-label-md font-semibold">E-mail</Text>
            <Input
              testID="sign-in-email"
              placeholder="seu@email.com"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
            {fieldState.error ? (
              <Text className="text-body-md text-expense-text">{fieldState.error.message}</Text>
            ) : null}
          </View>
        )}
      />

      <Controller
        control={form.control}
        name="password"
        render={({ field, fieldState }) => (
          <View className="gap-2">
            <Text className="text-label-md font-semibold">Senha</Text>
            <PasswordInput
              testID="sign-in-password"
              autoComplete="current-password"
              textContentType="password"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
            {fieldState.error ? (
              <Text className="text-body-md text-expense-text">{fieldState.error.message}</Text>
            ) : null}
          </View>
        )}
      />

      {signIn.error ? <Text className="text-body-md text-expense-text">{failureMessage(signIn.error)}</Text> : null}

      <Button
        size="lg"
        className="mt-2"
        accessibilityLabel={submitLabel}
        accessibilityState={{ disabled: signIn.isPending }}
        disabled={signIn.isPending}
        onPress={() => onSubmit()}
      >
        <Text>{submitLabel}</Text>
      </Button>
    </View>
  );
};
