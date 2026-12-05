import type { LucideIcon } from "lucide-react-native";
import { View } from "react-native";

import { cn } from "@/shared/lib/utils";

import { Button } from "./button";
import { Icon } from "./icon";
import { Text } from "./text";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
  variant?: "card-inline" | "full-screen";
};

/** Icon + title + body + optional call to action, centered in a card or the whole screen. */
export const EmptyState = ({ icon, title, body, action, variant = "full-screen" }: EmptyStateProps) => {
  const full = variant === "full-screen";
  return (
    <View className={cn("items-center justify-center gap-2", full ? "flex-1 p-6" : "p-4")}>
      <Icon as={icon} size={full ? 40 : 24} className="text-muted-foreground" />
      <Text accessibilityRole="header" className="text-center text-base leading-6 font-semibold text-foreground">
        {title}
      </Text>
      <Text className="text-center text-sm leading-5 text-muted-foreground">{body}</Text>
      {action ? (
        <Button className="mt-2 h-11" accessibilityLabel={action.label} onPress={action.onPress}>
          <Text>{action.label}</Text>
        </Button>
      ) : null}
    </View>
  );
};
