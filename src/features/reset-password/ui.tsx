import { router } from "expo-router";
import { Mail } from "lucide-react-native";
import { Controller } from "react-hook-form";
import { ActivityIndicator, View } from "react-native";

import { problemMessage } from "@/shared/api/problem-message";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { Input } from "@/shared/ui/input";
import { Text } from "@/shared/ui/text";

import { useResetPasswordForm } from "./model";

const ErrorText = ({ message }: { message?: string }) =>
  message ? <Text className="text-body-md text-expense-text">{message}</Text> : null;

/** Redefinir senha: the e-mail form, then the sent state on the same screen. */
export const ResetPasswordForm = () => {
  const { form, onSubmit, send, requestReset, sentTo, secondsLeft } = useResetPasswordForm();
  const failure = requestReset.error
    ? problemMessage(requestReset.error, "Não foi possível enviar o link. Tente de novo.")
    : undefined;

  if (sentTo) {
    const resendLabel = secondsLeft > 0 ? `Enviar de novo em ${secondsLeft} s` : "Enviar de novo";
    const resendDisabled = secondsLeft > 0 || requestReset.isPending;
    return (
      <View className="gap-4">
        <View className="size-14 items-center justify-center rounded-full bg-brand/10">
          <Icon as={Mail} size={28} className="text-brand" />
        </View>
        <Text className="text-headline-md font-bold text-foreground">Enviamos um link para {sentTo}</Text>
        <Text className="text-body-lg text-muted-foreground">Abra o e-mail no celular. Não chegou? Veja o spam.</Text>
        <ErrorText message={failure} />
        <Button size="lg" className="mt-2" onPress={() => router.dismissTo("/sign-in")}>
          <Text>Voltar para entrar</Text>
        </Button>
        <Button
          size="lg"
          variant="outline"
          accessibilityLabel={resendLabel}
          accessibilityState={{ disabled: resendDisabled }}
          disabled={resendDisabled}
          onPress={() => send(sentTo)}
        >
          <Text>{resendLabel}</Text>
        </Button>
      </View>
    );
  }

  return (
    <View className="gap-4">
      <Text className="text-headline-md font-bold text-foreground">Redefinir senha</Text>
      <Text className="text-body-lg text-muted-foreground">
        Digite seu e-mail e enviamos um link para criar uma senha nova.
      </Text>
      <Controller
        control={form.control}
        name="email"
        render={({ field, fieldState }) => (
          <View className="gap-2 pt-2">
            <Text className="text-label-md font-semibold">E-mail</Text>
            <Input
              testID="reset-password-email"
              placeholder="seu@email.com"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={() => onSubmit()}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
            <ErrorText message={fieldState.error?.message} />
          </View>
        )}
      />
      <ErrorText message={failure} />
      <Button
        size="lg"
        className="mt-2"
        accessibilityLabel="Enviar link"
        accessibilityState={{ disabled: requestReset.isPending }}
        disabled={requestReset.isPending}
        onPress={() => onSubmit()}
      >
        {requestReset.isPending ? <ActivityIndicator colorClassName="accent-primary-foreground" /> : null}
        <Text>Enviar link</Text>
      </Button>
    </View>
  );
};
