import { View } from "react-native";

import type { Schemas } from "@/shared/api/client";
import { Button } from "@/shared/ui/button";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { Text } from "@/shared/ui/text";

type CategoryChipsProps = {
  categories: Schemas["Category"][];
  selectedId: string;
  onSelect: (categoryId: string) => void;
};

export const CategoryChips = ({ categories, selectedId, onSelect }: CategoryChipsProps) => (
  <View className="flex-row flex-wrap gap-2">
    {categories.map((category) => {
      const selected = selectedId === category.id;
      return (
        <Button
          key={category.id}
          variant={selected ? "default" : "outline"}
          accessibilityState={{ selected }}
          className="h-11 rounded-full pr-4 pl-2"
          onPress={() => onSelect(category.id)}
        >
          <CategoryIcon icon={category.icon} color={category.color} />
          <Text className="text-sm leading-5">{category.name}</Text>
        </Button>
      );
    })}
  </View>
);
