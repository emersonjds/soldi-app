import { Pressable, ScrollView, View } from "react-native";

import type { Schemas } from "@/shared/api/client";
import { cn } from "@/shared/lib/utils";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { Text } from "@/shared/ui/text";

type CategoryChipsProps = {
  categories: Schemas["Category"][];
  selectedId: string;
  onSelect: (categoryId: string) => void;
};

/** One horizontal row of category circles with the name under each, as in the Lançar and Nova conta fixa frames. */
export const CategoryChips = ({ categories, selectedId, onSelect }: CategoryChipsProps) => (
  <ScrollView
    testID="category-row"
    horizontal
    showsHorizontalScrollIndicator={false}
    keyboardShouldPersistTaps="handled"
    className="-mx-4"
    contentContainerClassName="gap-1 px-4"
  >
    {categories.map((category) => {
      const selected = selectedId === category.id;
      return (
        <Pressable
          key={category.id}
          accessibilityRole="button"
          accessibilityLabel={category.name}
          accessibilityState={{ selected }}
          className="w-[84px] items-center gap-1 active:opacity-70"
          onPress={() => onSelect(category.id)}
        >
          <View className={cn("rounded-full border-2 p-0.5", selected ? "border-brand" : "border-transparent")}>
            <CategoryIcon size={44} icon={category.icon} color={category.color} />
          </View>
          <Text
            numberOfLines={1}
            className={cn("text-label-md", selected ? "font-semibold text-brand-strong" : "text-muted-foreground")}
          >
            {category.name}
          </Text>
        </Pressable>
      );
    })}
  </ScrollView>
);
