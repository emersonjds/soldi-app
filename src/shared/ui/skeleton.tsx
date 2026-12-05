import { View } from "react-native";

import { cn } from "@/shared/lib/utils";

// ponytail: RNR's pulse dropped; static fill like the shipped skeleton, add the pulse with the per-screen recipes.
/** Muted placeholder in the shape of the content it stands for; hidden from screen readers. */
function Skeleton({ className, ...props }: React.ComponentProps<typeof View> & React.RefAttributes<View>) {
  return (
    <View
      testID="skeleton"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn("w-full rounded-xl bg-muted", className)}
      {...props}
    />
  );
}

export { Skeleton };
