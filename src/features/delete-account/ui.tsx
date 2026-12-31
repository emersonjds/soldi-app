import { useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { useDeleteAccount } from "@/entities/session/model";
import { problemMessage, problemType } from "@/shared/api/problem-message";
import { Button } from "@/shared/ui/button";
import { PasswordInput } from "@/shared/ui/password-input";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";

const errorOf = (error: unknown) =>
  problemType(error) === "wrong-password"
    ? "Senha incorreta"
    : problemMessage(error, "Não foi possível excluir a conta. Tente de novo.");

/** Excluir conta: soldi-api asks for the password, which stands in for a typed confirmation word. */
export const DeleteAccountSheet = ({ onClose }: { onClose: () => void }) => {
  const deleteAccount = useDeleteAccount();
  const [password, setPassword] = useState("");

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-5 p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader title="Excluir conta" onClose={onClose} />
      <Text className="text-body-lg text-foreground">
        Apaga sua conta e todos os seus lançamentos. Não dá para desfazer.
      </Text>
      <View className="gap-2">
        <Text className="text-label-md font-semibold text-foreground">Sua senha</Text>
        <PasswordInput
          testID="delete-account-password"
          accessibilityLabel="Sua senha"
          autoComplete="current-password"
          textContentType="password"
          value={password}
          onChangeText={setPassword}
        />
        {deleteAccount.isError ? (
          <Text className="text-body-md text-destructive">{errorOf(deleteAccount.error)}</Text>
        ) : null}
      </View>
      <Button
        testID="delete-account-submit"
        variant="destructive"
        className="h-13 rounded-[14px]"
        disabled={!password || deleteAccount.isPending}
        onPress={() => deleteAccount.mutate(password)}
      >
        {deleteAccount.isPending ? <ActivityIndicator colorClassName="accent-primary-foreground" /> : null}
        <Text className="text-base leading-6 font-semibold">Excluir conta</Text>
      </Button>
    </ScrollView>
  );
};
