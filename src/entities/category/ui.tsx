import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import type { Schemas } from "@/shared/api/client";
import { cn } from "@/shared/lib/utils";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { Chip } from "@/shared/ui/chip";
import { Input } from "@/shared/ui/input";
import { Text } from "@/shared/ui/text";

import { usePendingPickStore } from "./pending-pick";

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

type Category = Schemas["Category"];

const pickable = (category: Category) => !category.is_card_group && !category.is_savings;

/** The row of a kind: its top-level categories, card groups and Economia left out. */
export const topCategories = (categories: Category[], kind: Schemas["CategoryKind"]) =>
  categories.filter((category) => category.kind === kind && category.parent_id == null && pickable(category));

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

type CategoryPickerProps = {
  /** Every category; the picker keeps `kind`'s own. */
  categories: Category[];
  kind: Schemas["CategoryKind"];
  selectedId: string;
  onSelect: (categoryId: string) => void;
};

/**
 * The kind's top-level row plus `Ver todas`: every group with its subcategories of the kind and a name search. A parent
 * of another kind heads its group without being picked (D26); a picked subcategory reads `Mercado › Hortifruti`.
 */
export const CategoryPicker = ({ categories, kind, selectedId, onSelect }: CategoryPickerProps) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const row = topCategories(categories, kind);
  const selected = categories.find((category) => category.id === selectedId);
  const parent = selected?.parent_id ? categories.find((category) => category.id === selected.parent_id) : undefined;

  const query = plain(search.trim());
  const matches = (category: Category) => plain(category.name).includes(query);
  const groups = categories
    .filter((top) => top.parent_id == null && pickable(top))
    .map((top) => {
      const children = categories.filter((child) => child.parent_id === top.id && child.kind === kind);
      return { top, children: matches(top) ? children : children.filter(matches) };
    })
    .filter(({ top, children }) => children.length > 0 || (top.kind === kind && matches(top)));

  const pick = (categoryId: string) => {
    onSelect(categoryId);
    setOpen(false);
    setSearch("");
  };

  const pending = usePendingPickStore((state) => state.pending);
  const take = usePendingPickStore((state) => state.take);
  useEffect(() => {
    if (pending?.kind !== kind) return;
    const categoryId = take(kind);
    if (!categoryId) return;
    onSelect(categoryId);
    setOpen(false);
    setSearch("");
  }, [pending, kind, take, onSelect]);

  const create = () => {
    const name = search.trim();
    router.push({ pathname: "/categories/new", params: { kind, pick: "1", ...(name && { name }) } });
  };

  return (
    <View className="gap-2">
      <CategoryChips categories={row} selectedId={parent?.id ?? selectedId} onSelect={onSelect} />
      <View className="flex-row flex-wrap items-center gap-2">
        {parent && selected ? (
          <Chip label={`${parent.name} › ${selected.name}`} selected onPress={() => setOpen(true)} />
        ) : null}
        <Chip variant="link" label={open ? "Ver menos" : "Ver todas"} onPress={() => setOpen(!open)} />
      </View>
      {open ? (
        <View className="gap-3">
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar categoria"
            accessibilityLabel="Buscar categoria"
            className="h-12 rounded-xl"
          />
          {groups.length === 0 ? <Text className="text-muted-foreground">Nenhuma categoria encontrada.</Text> : null}
          {groups.map(({ top, children }) => (
            <View key={top.id} className="gap-2">
              {top.kind === kind ? (
                <Chip label={top.name} selected={selectedId === top.id} onPress={() => pick(top.id)} />
              ) : (
                <Text className="text-label-md font-semibold text-muted-foreground">{top.name}</Text>
              )}
              {children.length > 0 ? (
                <View className="ml-4 flex-row flex-wrap gap-2">
                  {children.map((child) => (
                    <Chip
                      key={child.id}
                      label={child.name}
                      selected={selectedId === child.id}
                      onPress={() => pick(child.id)}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ))}
          <Chip variant="link" label="Nova categoria" onPress={create} />
        </View>
      ) : null}
    </View>
  );
};
