import Constants from "expo-constants";
import { router } from "expo-router";
import {
  ChevronRight,
  CircleHelp,
  CreditCard,
  FlaskConical,
  type LucideIcon,
  ReceiptText,
  SunMoon,
  Tags,
  Thermometer,
  Trash2,
  UserRound,
} from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { APPEARANCE_LABELS, useAppearanceStore } from "@/entities/appearance/model";
import { useAdmin, useFeature, useSession, useSignOut } from "@/entities/session/model";
import { useSettings } from "@/entities/settings/model";
import { RemindersSettings } from "@/features/bill-reminders/ui";
import { formatBRL } from "@/shared/lib/format-brl";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
import { ScreenHeader } from "@/shared/ui/screen-header";
import { Text } from "@/shared/ui/text";

type MenuRowProps = { icon: LucideIcon; title: string; caption?: string; destructive?: boolean; onPress: () => void };

const MenuRow = ({ icon, title, caption, destructive, onPress }: MenuRowProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={caption ? `${title}, ${caption}` : title}
    onPress={onPress}
    className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-muted"
  >
    <Icon as={icon} size={22} className={destructive ? "text-destructive" : "text-foreground"} />
    <View className="flex-1">
      <Text className={cn("text-body-lg", destructive ? "text-destructive" : "text-foreground")}>{title}</Text>
      {caption ? <Text className="text-body-md text-muted-foreground">{caption}</Text> : null}
    </View>
    <Icon as={ChevronRight} size={20} className={destructive ? "text-destructive" : "text-muted-foreground"} />
  </Pressable>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View className="gap-2">
    <Text className="px-1 text-label-md font-semibold text-muted-foreground">{title}</Text>
    <Card className="gap-0 overflow-hidden p-0">{children}</Card>
  </View>
);

/** Ajustes: grouped rows to each settings screen, Sair and the app version. */
export const SettingsMenu = () => {
  const session = useSession();
  const admin = useAdmin();
  const showsCards = useFeature("cards");
  const settings = useSettings();
  const signOut = useSignOut();
  const appearance = useAppearanceStore((state) => state.choice);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Ajustes" />
      <ScrollView contentContainerClassName="gap-5 px-4 pt-4 pb-8">
        <Section title="Organização">
          <MenuRow icon={ReceiptText} title="Contas fixas" onPress={() => router.push("/bills")} />
          <MenuRow
            icon={CreditCard}
            title="Cartões"
            caption={showsCards ? "Faturas de cada cartão" : undefined}
            onPress={() => router.push("/cards")}
          />
          <MenuRow icon={Tags} title="Categorias" onPress={() => router.push("/categories")} />
        </Section>
        <Section title="Termômetro">
          <MenuRow
            icon={Thermometer}
            title="Faixas e saldo inicial"
            caption={settings.data && `Crítico abaixo de ${formatBRL(settings.data.tier_red)}`}
            onPress={() => router.push("/thermometer")}
          />
        </Section>
        <Section title="Aparência">
          <MenuRow
            icon={SunMoon}
            title="Aparência"
            caption={APPEARANCE_LABELS[appearance]}
            onPress={() => router.push("/settings/appearance")}
          />
        </Section>
        <Section title="Lembretes">
          <RemindersSettings />
        </Section>
        <Section title="Dados">
          <MenuRow
            icon={Trash2}
            title="Apagar lançamentos"
            destructive
            onPress={() => router.push("/settings/erase-transactions")}
          />
        </Section>
        <Section title="Ajuda">
          <MenuRow icon={CircleHelp} title="Tour de boas-vindas" onPress={() => router.push("/tour?replay=1")} />
        </Section>
        <Section title="Conta">
          <MenuRow
            icon={UserRound}
            title="Minha conta"
            caption={session.data?.email}
            onPress={() => router.push("/account")}
          />
        </Section>
        {admin ? (
          <Section title="Administração">
            <MenuRow
              icon={FlaskConical}
              title="Menus em teste"
              caption="Quem vê cada menu"
              onPress={() => router.push("/settings/menus")}
            />
          </Section>
        ) : null}
        {/* Inline, not Alert.alert: a native alert draws above the privacy cover and the biometric lock. */}
        {confirmingSignOut ? (
          <View className="gap-3">
            <Text className="text-base leading-6 font-semibold text-foreground">Sair da conta?</Text>
            <View className="flex-row gap-3">
              <Button
                variant="outline"
                className="h-12 flex-1"
                disabled={signOut.isPending}
                onPress={() => setConfirmingSignOut(false)}
              >
                <Text>Cancelar</Text>
              </Button>
              <Button
                variant="destructive"
                className="h-12 flex-1"
                disabled={signOut.isPending}
                onPress={() => signOut.mutate()}
              >
                <Text>Sair</Text>
              </Button>
            </View>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sair"
            testID="sign-out"
            onPress={() => setConfirmingSignOut(true)}
            className="min-h-11 justify-center self-start px-1"
          >
            <Text className="text-body-lg font-semibold text-destructive">Sair</Text>
          </Pressable>
        )}
        {Constants.expoConfig?.version ? (
          <Text className="text-center text-body-md text-muted-foreground">{`Versão ${Constants.expoConfig.version}`}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};
