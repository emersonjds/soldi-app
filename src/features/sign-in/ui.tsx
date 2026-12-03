import { Controller } from "react-hook-form";
import { Pressable, Text, TextInput, View } from "react-native";

import { ApiError } from "@/shared/api/client";

import { useSignInForm } from "./model";

const failureMessage = (error: Error) => {
  if (error instanceof ApiError && error.status === 401) return "E-mail ou senha incorretos";
  if (error instanceof ApiError && error.status === 429) return "Muitas tentativas. Espere um pouco e tente de novo.";
  return "Não foi possível entrar. Tente de novo.";
};

export const SignInForm = () => {
  const { form, onSubmit, signIn } = useSignInForm();

  return (
    <View className="gap-4">
      <Controller
        control={form.control}
        name="email"
        render={({ field, fieldState }) => (
          <View className="gap-1">
            <Text className="text-sm text-foreground">E-mail</Text>
            <TextInput
              testID="sign-in-email"
              className="h-12 rounded-xl border border-border px-4 text-base text-foreground"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
            {fieldState.error ? <Text className="text-sm text-expense">{fieldState.error.message}</Text> : null}
          </View>
        )}
      />

      <Controller
        control={form.control}
        name="password"
        render={({ field, fieldState }) => (
          <View className="gap-1">
            <Text className="text-sm text-foreground">Senha</Text>
            <TextInput
              testID="sign-in-password"
              className="h-12 rounded-xl border border-border px-4 text-base text-foreground"
              secureTextEntry
              autoComplete="password"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
            {fieldState.error ? <Text className="text-sm text-expense">{fieldState.error.message}</Text> : null}
          </View>
        )}
      />

      {signIn.error ? <Text className="text-sm text-expense">{failureMessage(signIn.error)}</Text> : null}

      <Pressable
        onPress={() => onSubmit()}
        disabled={signIn.isPending}
        className="h-12 items-center justify-center rounded-xl bg-brand active:bg-brand-hover"
      >
        <Text className="text-base font-semibold text-white">{signIn.isPending ? "Entrando…" : "Entrar"}</Text>
      </Pressable>
    </View>
  );
};
