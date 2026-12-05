import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";

import { type Session, useSession, useUpdateName } from "@/entities/session/model";
import { problemMessage } from "@/shared/api/problem-message";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";

const ROW = "min-h-14 flex-row items-center gap-3 px-4 py-3";

const NameRow = ({ name }: { name: string }) => {
  const updateName = useUpdateName();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (draft === null) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Nome, ${name}`}
        onPress={() => setDraft(name)}
        className={`${ROW} active:bg-muted`}
      >
        <Text className="text-body-lg text-foreground">Nome</Text>
        <Text numberOfLines={1} className="flex-1 text-right text-body-lg text-muted-foreground">
          {name}
        </Text>
        <Icon as={ChevronRight} size={20} className="text-muted-foreground" />
      </Pressable>
    );
  }

  const save = () => {
    const trimmed = draft.trim();
    if (!trimmed) return setError("Informe seu nome");
    setError(null);
    updateName.mutate(trimmed, {
      onSuccess: () => setDraft(null),
      onError: (saveError) => setError(problemMessage(saveError, "Não foi possível salvar. Tente de novo.")),
    });
  };

  return (
    <View className="gap-2 px-4 py-3">
      <Text className="text-label-md font-semibold text-foreground">Nome</Text>
      <View className="flex-row gap-2">
        <Input
          testID="account-name"
          accessibilityLabel="Nome"
          autoFocus
          autoComplete="name"
          textContentType="name"
          maxLength={60}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={save}
          className="h-12 flex-1 rounded-xl"
        />
        <Button
          testID="account-name-save"
          className="h-12 rounded-xl bg-brand px-4 active:bg-brand-hover"
          disabled={updateName.isPending}
          onPress={save}
        >
          {updateName.isPending ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className="font-semibold text-brand-foreground">Salvar</Text>
        </Button>
      </View>
      {error ? <Text className="text-body-md text-destructive">{error}</Text> : null}
    </View>
  );
};

const AccountDetails = ({ session }: { session: Session }) => (
  <ScrollView
    className="flex-1 bg-background"
    contentContainerClassName="gap-5 p-4 pb-8"
    keyboardShouldPersistTaps="handled"
  >
    <View className="items-center gap-3 py-2">
      <View className="size-16 items-center justify-center rounded-full bg-brand">
        <Text aria-hidden className="text-headline-lg font-bold text-brand-foreground">
          {session.name.charAt(0).toUpperCase()}
        </Text>
      </View>
      <Text className="text-headline-md font-bold text-foreground">{session.name}</Text>
    </View>
    <Card className="gap-0 overflow-hidden p-0">
      <NameRow name={session.name} />
      <View className={`${ROW} border-t border-border`}>
        <Text className="text-body-lg text-foreground">E-mail</Text>
        <Text numberOfLines={1} className="flex-1 text-right text-body-lg text-muted-foreground">
          {session.email}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Senha"
        onPress={() => router.push("/account/change-password")}
        className={`${ROW} border-t border-border active:bg-muted`}
      >
        <Text className="text-body-lg text-foreground">Senha</Text>
        <Text aria-hidden className="flex-1 text-right text-body-lg text-muted-foreground">
          ••••••••
        </Text>
        <Icon as={ChevronRight} size={20} className="text-muted-foreground" />
      </Pressable>
    </Card>
    <Card className="gap-0 overflow-hidden p-0">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Excluir conta"
        onPress={() => router.push("/account/delete")}
        className={`${ROW} active:bg-muted`}
      >
        <Text className="text-body-lg font-semibold text-destructive">Excluir conta</Text>
      </Pressable>
    </Card>
  </ScrollView>
);

/** Minha conta: name (inline edit), e-mail, Senha and Excluir conta. */
export const AccountScreen = () => {
  const session = useSession();
  if (session.isPending) {
    return (
      <View className="flex-1 items-center gap-5 bg-background p-4">
        <Skeleton className="size-16 rounded-full" />
        <Skeleton className="h-44" />
        <Skeleton className="h-14" />
      </View>
    );
  }
  if (session.isError) return <ErrorState error={session.error} onRetry={() => session.refetch()} />;
  return session.data ? <AccountDetails session={session.data} /> : null;
};
