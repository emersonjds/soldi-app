import { Button, XStack } from "tamagui";

import type { Schemas } from "@/shared/api/client";
import { CategoryIcon } from "@/shared/ui/category-icon";

type CategoryChipsProps = {
  categories: Schemas["Category"][];
  selectedId: string;
  onSelect: (categoryId: string) => void;
};

export const CategoryChips = ({ categories, selectedId, onSelect }: CategoryChipsProps) => (
  <XStack gap="2" flexWrap="wrap">
    {categories.map((category) => (
      <Button
        key={category.id}
        theme={selectedId === category.id ? "brand" : undefined}
        icon={<CategoryIcon icon={category.icon} color={category.color} />}
        onPress={() => onSelect(category.id)}
      >
        {category.name}
      </Button>
    ))}
  </XStack>
);
