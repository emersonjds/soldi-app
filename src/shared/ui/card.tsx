import { View } from "react-native";

import { cn } from "@/shared/lib/utils";
import { TextClassContext } from "@/shared/ui/text";

function Card({ className, ...props }: React.ComponentProps<typeof View> & React.RefAttributes<View>) {
  return (
    <TextClassContext.Provider value="text-card-foreground">
      <View
        className={cn(
          "bg-card border-border flex flex-col gap-3 rounded-card border p-4 shadow-sm shadow-black/5",
          className,
        )}
        {...props}
      />
    </TextClassContext.Provider>
  );
}

export { Card };
