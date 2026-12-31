import { Clock } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";

import { cn } from "@/shared/lib/utils";

import { CategoryIcon } from "./category-icon";
import { Icon } from "./icon";
import { Text } from "./text";

type ListRowProps = {
  icon: string;
  color: string;
  title: string;
  caption?: string;
  trailing?: ReactNode;
  muted?: boolean;
  tint?: "overdue";
  testID?: string;
};

/** Category icon + title + caption + trailing; `muted` for what has not happened yet, `tint` for overdue. */
export const ListRow = ({ icon, color, title, caption, trailing, muted, tint, testID }: ListRowProps) => (
  <View
    testID={testID}
    className={cn("min-h-11 flex-row items-center gap-3 px-4 py-2", tint ? "bg-expense-soft" : "bg-transparent")}
  >
    <CategoryIcon size={40} icon={icon} color={color} />
    <View className="flex-1">
      <Text
        numberOfLines={2}
        className={cn("text-label-md font-semibold", muted ? "text-muted-foreground" : "text-foreground")}
      >
        {title}
      </Text>
      {caption ? (
        <View className="flex-row items-center gap-1">
          {tint ? <Icon as={Clock} testID="overdue-clock" size={12} className="text-expense-text" /> : null}
          <Text className={cn("shrink text-caption", tint ? "text-expense-text" : "text-muted-foreground")}>
            {caption}
          </Text>
        </View>
      ) : null}
    </View>
    {trailing}
  </View>
);
