import { useQueryClient } from "@tanstack/react-query";
import { Linking, View } from "react-native";

import { enableReminders } from "@/entities/bill/reminder-service";
import { Button } from "@/shared/ui/button";
import { Chip } from "@/shared/ui/chip";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Switch } from "@/shared/ui/switch";
import { Text } from "@/shared/ui/text";

import { useReminderSettings } from "./model";

export const RemindersPrompt = ({ onClose }: { onClose: () => void }) => {
  const queryClient = useQueryClient();
  const activate = () =>
    enableReminders(queryClient)
      .catch(() => false)
      .finally(onClose);
  return (
    <View className="flex-1 gap-5 bg-background p-4 pb-8">
      <SheetHeader title="Quer um lembrete na véspera?" onClose={onClose} />
      <Text className="text-body-lg text-muted-foreground">
        Avisamos às 9h do dia anterior ao vencimento. Nada sai do seu celular.
      </Text>
      <View className="gap-2">
        <Button className="h-13 rounded-[14px]" onPress={() => void activate()}>
          <Text className="text-base leading-6 font-semibold">Ativar lembretes</Text>
        </Button>
        <Button variant="ghost" className="h-13 rounded-[14px]" onPress={onClose}>
          <Text className="text-base leading-6 font-semibold">Agora não</Text>
        </Button>
      </View>
    </View>
  );
};

const TIMINGS = [
  { timing: "day-before", label: "Na véspera" },
  { timing: "due-day", label: "No dia" },
] as const;

/** The Ajustes › Lembretes rows. */
export const RemindersSettings = () => {
  const { settings, setEnabled, setTiming } = useReminderSettings();
  if (!settings.data) return null;
  const { prefs, granted, denied } = settings.data;
  const on = prefs.enabled && granted;
  return (
    <View className="gap-3 px-4 py-3">
      <View className="min-h-11 flex-row items-center gap-3">
        <Text className="flex-1 text-body-lg text-foreground">Lembrar contas a vencer</Text>
        <Switch
          accessibilityLabel="Lembrar contas a vencer"
          checked={on}
          onCheckedChange={(checked) => void setEnabled(checked).catch(() => undefined)}
        />
      </View>
      {on ? (
        <View className="flex-row gap-2">
          {TIMINGS.map(({ timing, label }) => (
            <Chip
              key={timing}
              label={label}
              selected={prefs.timing === timing}
              onPress={() => void setTiming(timing).catch(() => undefined)}
            />
          ))}
        </View>
      ) : null}
      {denied ? (
        <View className="gap-2">
          <Text className="text-body-md text-muted-foreground">
            Ative as notificações do Soldi nas configurações do celular
          </Text>
          <Button variant="outline" className="self-start" onPress={() => void Linking.openSettings()}>
            <Text>Abrir configurações</Text>
          </Button>
        </View>
      ) : null}
    </View>
  );
};
