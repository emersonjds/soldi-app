import { cn } from "@/shared/lib/utils";

import { Button } from "./button";
import { Text } from "./text";

type TextLinkProps = { children: string; onPress: () => void; accessibilityLabel?: string; className?: string };

/** Inline text link with a 44 pt touch area around a 20 pt line. */
export const TextLink = ({ children, onPress, accessibilityLabel, className }: TextLinkProps) => (
  <Button
    variant="link"
    role="link"
    accessibilityLabel={accessibilityLabel}
    hitSlop={12}
    onPress={onPress}
    className="h-auto self-start px-0 py-0"
  >
    <Text className={cn("text-label-md font-semibold text-brand-strong", className)}>{children}</Text>
  </Button>
);
