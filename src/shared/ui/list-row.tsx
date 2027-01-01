import type { ReactNode } from "react";
import { View } from "react-native";

import { cn } from "@/shared/lib/utils";

import { CategoryIcon } from "./category-icon";
import { Text } from "./text";

type ListRowProps = {
  icon: string;
  color: string;
  /** Takes the place of the category icon, in its 40px slot. */
  mark?: ReactNode;
  title: string;
  caption?: string;
  trailing?: ReactNode;
  muted?: boolean;
  testID?: string;
};

/** Category icon + title + caption + trailing; `muted` for what has not happened yet. */
export const ListRow = ({ icon, color, mark, title, caption, trailing, muted, testID }: ListRowProps) => (
  <View testID={testID} className="min-h-11 flex-row items-center gap-3 bg-transparent px-4 py-2">
    {mark ?? <CategoryIcon size={40} icon={icon} color={color} />}
    <View className="flex-1">
      <Text
        numberOfLines={2}
        className={cn("text-label-md font-semibold", muted ? "text-muted-foreground" : "text-foreground")}
      >
        {title}
      </Text>
      {caption ? <Text className="text-caption text-muted-foreground">{caption}</Text> : null}
    </View>
    {trailing}
  </View>
);
