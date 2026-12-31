import { Circle, CircleDot } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";

import { APPEARANCE_LABELS, APPEARANCES, useAppearanceStore } from "@/entities/appearance/model";
import { cn } from "@/shared/lib/utils";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";

const AUTOMATIC_HINT = "Segue o seu aparelho";

/** Aparência: Claro, Escuro or Automático, applied on the tap. */
export const ChooseAppearance = () => {
  const { choice, choose } = useAppearanceStore();

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="p-4 pb-8">
      <Card accessibilityRole="radiogroup" accessibilityLabel="Aparência" className="gap-0 overflow-hidden p-0">
        {APPEARANCES.map((appearance, index) => {
          const label = APPEARANCE_LABELS[appearance];
          const hint = appearance === "auto" ? AUTOMATIC_HINT : undefined;
          const checked = appearance === choice;
          return (
            <Pressable
              key={appearance}
              accessibilityRole="radio"
              accessibilityLabel={hint ? `${label}, ${hint}` : label}
              accessibilityState={{ checked }}
              onPress={() => choose(appearance)}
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
              <View className="flex-1">
                <Text className="text-body-lg text-foreground">{label}</Text>
                {hint ? <Text className="text-body-md text-muted-foreground">{hint}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </Card>
    </ScrollView>
  );
};
