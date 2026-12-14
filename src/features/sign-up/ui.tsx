import { router } from "expo-router";
import { Controller } from "react-hook-form";
import { ActivityIndicator, View } from "react-native";

import { ApiError } from "@/shared/api/client";
import { problemMessage } from "@/shared/api/problem-message";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { PasswordInput } from "@/shared/ui/password-input";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";

import { useSignUpForm } from "./model";

const FieldError = ({ message }: { message?: string }) =>
  message ? <Text className="text-body-md text-expense-text">{message}</Text> : null;

const backToSignIn = () => router.dismissTo("/sign-in");

/** Criar conta: name, e-mail, password and its confirmation; the submit sits at the bottom of the screen. */
export const SignUpForm = () => {
  const { form, onSubmit, signUp } = useSignUpForm();
  const { errors } = form.formState;
  const serverError = Object.keys(errors).length > 0 ? null : signUp.error;
  const emailTaken = serverError instanceof ApiError && serverError.status === 409;

  return (
    <View className="flex-1 gap-4">
      <Controller
        control={form.control}
        name="name"
        render={({ field }) => (
          <View className="gap-2">
            <Text className="text-label-md font-semibold">Nome</Text>
            <Input
              ref={field.ref}
              testID="sign-up-name"
              placeholder="Seu nome"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => form.setFocus("email")}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
            <FieldError message={errors.name?.message} />
          </View>
        )}
      />

      <Controller
        control={form.control}
        name="email"
        render={({ field }) => (
          <View className="gap-2">
            <Text className="text-label-md font-semibold">E-mail</Text>
            <Input
              ref={field.ref}
              testID="sign-up-email"
              placeholder="seu@email.com"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => form.setFocus("password")}
              value={field.value}
              onChangeText={(email) => {
                signUp.reset();
                field.onChange(email);
              }}
              onBlur={field.onBlur}
            />
            {emailTaken ? (
              <View className="flex-row items-center gap-3">
                <FieldError message="Este e-mail já tem conta." />
                <TextLink onPress={backToSignIn}>Entrar</TextLink>
              </View>
            ) : (
              <FieldError message={errors.email?.message} />
            )}
          </View>
        )}
      />

      <Controller
        control={form.control}
        name="password"
        render={({ field }) => (
          <View className="gap-2">
            <Text className="text-label-md font-semibold">Senha</Text>
            <PasswordInput
              ref={field.ref}
              testID="sign-up-password"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => form.setFocus("passwordConfirmation")}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
            {errors.password?.message ? (
              <FieldError message={errors.password.message} />
            ) : (
              <Text className="text-body-md text-muted-foreground">Pelo menos 8 caracteres</Text>
            )}
          </View>
        )}
      />

      <Controller
        control={form.control}
        name="passwordConfirmation"
        render={({ field }) => (
          <View className="gap-2">
            <Text className="text-label-md font-semibold">Confirmar senha</Text>
            <PasswordInput
              ref={field.ref}
              testID="sign-up-password-confirmation"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={() => onSubmit()}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={() => {
                field.onBlur();
                void form.trigger("passwordConfirmation");
              }}
            />
            <FieldError message={errors.passwordConfirmation?.message} />
          </View>
        )}
      />

      <View className="mt-auto gap-4 pt-6">
        {serverError && !emailTaken ? (
          <FieldError message={problemMessage(serverError, "Não foi possível criar a conta. Tente de novo.")} />
        ) : null}
        <Button
          size="lg"
          accessibilityLabel="Criar conta"
          accessibilityState={{ disabled: signUp.isPending }}
          disabled={signUp.isPending}
          onPress={() => onSubmit()}
        >
          {signUp.isPending ? <ActivityIndicator colorClassName="accent-primary-foreground" /> : null}
          <Text>Criar conta</Text>
        </Button>
        <View className="flex-row items-center justify-center gap-2">
          <Text className="text-body-md text-muted-foreground">Já tem conta?</Text>
          <TextLink accessibilityLabel="Já tem conta? Entrar" onPress={backToSignIn}>
            Entrar
          </TextLink>
        </View>
      </View>
    </View>
  );
};
