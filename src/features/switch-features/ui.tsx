import { Circle, CircleDot } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";

import { useFeatureSwitches, useSwitchFeature } from "@/entities/session/feature-switches";
import type { Schemas } from "@/shared/api/client";
import { cn } from "@/shared/lib/utils";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { useToastStore } from "@/shared/ui/undo-toast";

const LOAD_FAILED = "Não foi possível carregar os menus.";
const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

const FEATURE_LABEL: Record<Schemas["Feature"], string> = { cards: "Cartões" };

const STATES: { state: Schemas["FeatureState"]; label: string }[] = [
  { state: "off", label: "Desligado" },
  { state: "only-me", label: "Só eu" },
  { state: "everyone", label: "Todos" },
];

const SAO_PAULO = { timeZone: "America/Sao_Paulo" };
const dayFormat = new Intl.DateTimeFormat("pt-BR", SAO_PAULO);
const timeFormat = new Intl.DateTimeFormat("pt-BR", { ...SAO_PAULO, hour: "2-digit", minute: "2-digit" });

const lastChange = (changedAt: string | null) => {
  if (!changedAt) return "Nunca alterado";
  const changed = new Date(changedAt);
  return `Alterado em ${dayFormat.format(changed)} às ${timeFormat.format(changed)}`;
};

const FeatureSwitchGroup = ({ feature, state, changed_at }: Schemas["FeatureSwitch"]) => {
  const switchFeature = useSwitchFeature(feature);
  const disabled = switchFeature.isPending;
  const current = switchFeature.isPending ? switchFeature.variables : state;

  const save = (picked: Schemas["FeatureState"]) => {
    if (picked === current) return;
    switchFeature
      .mutateAsync(picked)
      .catch(() => useToastStore.getState().show({ message: SAVE_FAILED, tone: "error" }));
  };

  return (
    <View className="gap-2">
      <Text accessibilityRole="header" className="px-1 text-label-md font-semibold text-muted-foreground">
        {FEATURE_LABEL[feature]}
      </Text>
      <Card
        accessibilityRole="radiogroup"
        accessibilityLabel={FEATURE_LABEL[feature]}
        className={cn("gap-0 overflow-hidden p-0", disabled && "opacity-50")}
      >
        {STATES.map((option, index) => {
          const checked = option.state === current;
          return (
            <Pressable
              key={option.state}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              onPress={() => save(option.state)}
              className={cn(
                "min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-muted",
                index > 0 && "border-t border-border",
              )}
            >
              <Icon
                as={checked ? CircleDot : Circle}
                size={22}
                className={checked ? "text-brand" : "text-muted-foreground"}
              />
              <Text className="flex-1 text-body-lg text-foreground">{option.label}</Text>
            </Pressable>
          );
        })}
      </Card>
      <View className="px-1">
        <Text className="text-body-md text-muted-foreground">Vale no próximo acesso de cada pessoa.</Text>
        <Text className="text-body-md text-muted-foreground">{lastChange(changed_at)}</Text>
      </View>
    </View>
  );
};

export const FeatureSwitchesSkeleton = () => (
  <View className="flex-1 gap-3 bg-background p-4">
    <Skeleton className="h-14" />
    <Skeleton className="h-14" />
    <Skeleton className="h-14" />
  </View>
);

/** Menus em teste: who sees each menu, saved on the tap. */
export const FeatureSwitches = () => {
  const switches = useFeatureSwitches();
  if (switches.data) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerClassName="gap-5 p-4 pb-8">
        {switches.data.map((featureSwitch) => (
          <FeatureSwitchGroup key={featureSwitch.feature} {...featureSwitch} />
        ))}
      </ScrollView>
    );
  }
  if (switches.isError)
    return <ErrorState title={LOAD_FAILED} error={switches.error} onRetry={() => switches.refetch()} />;
  return <FeatureSwitchesSkeleton />;
};
