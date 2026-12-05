import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { useCategories } from "@/entities/category/model";
import type { Schemas } from "@/shared/api/client";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";

type Category = Schemas["Category"];
type NewParams = { kind: Schemas["CategoryKind"] } | { parentId: string };
type Row = { category: Category; parent?: Category };
type Section = { title: string; rows: Row[]; newParams: NewParams };
type Item = { key: string } & (
  | { type: "header"; title: string }
  | { type: "row"; row: Row; first: boolean; last: boolean }
  | { type: "empty"; section: Section }
);

/** Frame sections: Entrada, Conta, Diário by kind, each parent followed by its subcategories; Economia lists the cofrinhos. */
const sectionsOf = (categories: Category[]): Section[] => {
  const childrenOf = (parent: Category) => categories.filter((candidate) => candidate.parent_id === parent.id);
  const topLevel = categories.filter((candidate) => candidate.parent_id == null && !candidate.is_savings);
  const byKind = (kind: Schemas["CategoryKind"]) =>
    topLevel
      .filter((candidate) => candidate.kind === kind)
      .flatMap((parent) => [{ category: parent }, ...childrenOf(parent).map((child) => ({ category: child, parent }))]);
  const savings = categories.find((candidate) => candidate.is_savings && candidate.kind === "bill");
  return [
    { title: "Entrada", rows: byKind("income"), newParams: { kind: "income" } },
    { title: "Conta", rows: byKind("bill"), newParams: { kind: "bill" } },
    { title: "Diário", rows: byKind("daily"), newParams: { kind: "daily" } },
    ...(savings
      ? [
          {
            title: "Economia",
            rows: childrenOf(savings).map((cofrinho) => ({ category: cofrinho })),
            newParams: { parentId: savings.id },
          },
        ]
      : []),
  ];
};

const itemsOf = (sections: Section[]): Item[] =>
  sections.flatMap((section): Item[] => [
    { key: `header-${section.title}`, type: "header", title: section.title },
    ...(section.rows.length === 0
      ? [{ key: `empty-${section.title}`, type: "empty" as const, section }]
      : section.rows.map((row, index) => ({
          key: row.category.id,
          type: "row" as const,
          row,
          first: index === 0,
          last: index === section.rows.length - 1,
        }))),
  ]);

const openNewCategory = (params?: NewParams) =>
  router.push(params ? { pathname: "/categories/new", params } : "/categories/new");

/** One segment of a section's card: hairline sides, rounded at the ends; a subcategory hangs from a connector line. */
const CategoryRow = ({ row: { category, parent }, first, last }: { row: Row; first: boolean; last: boolean }) => (
  <View
    className={cn(
      "min-h-14 flex-row items-center border-x border-t border-border bg-card px-4",
      first && "rounded-t-card",
      last && "rounded-b-card border-b",
    )}
  >
    <View
      testID="category-row"
      accessible
      accessibilityLabel={parent ? `${category.name}, em ${parent.name}` : category.name}
      className={cn("flex-1 flex-row items-center gap-3 py-3", parent && "ml-5 border-l-2 border-border pl-4")}
    >
      <CategoryIcon size={parent ? 36 : 40} icon={category.icon} color={category.color} />
      <Text numberOfLines={2} className="flex-1 text-body-md font-semibold text-foreground">
        {category.name}
      </Text>
    </View>
  </View>
);

const EmptySection = ({ section }: { section: Section }) => (
  <View className="min-h-14 flex-row items-center gap-2 rounded-card border border-border bg-card px-4">
    <Text className="flex-1 text-body-md text-muted-foreground">{`Nenhuma categoria de ${section.title}.`}</Text>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Criar categoria de ${section.title}`}
      onPress={() => openNewCategory(section.newParams)}
      className="min-h-11 justify-center px-2"
    >
      <Text className="text-body-md font-semibold text-brand">Criar</Text>
    </Pressable>
  </View>
);

const renderItem = ({ item }: { item: Item }) => {
  if (item.type === "header")
    return (
      <Text
        accessibilityRole="header"
        className="px-1 pt-5 pb-2 text-label-md font-semibold uppercase text-muted-foreground"
      >
        {item.title}
      </Text>
    );
  if (item.type === "empty") return <EmptySection section={item.section} />;
  return <CategoryRow row={item.row} first={item.first} last={item.last} />;
};

/** Categorias: every active category by section, reached from Ajustes › Organização. */
export const CategoryList = () => {
  const categories = useCategories();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await categories.refetch();
    setRefreshing(false);
  };

  const body = () => {
    if (categories.isError) return <ErrorState error={categories.error} onRetry={() => void categories.refetch()} />;
    if (!categories.data)
      return (
        <View className="gap-2 p-4">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </View>
      );
    return (
      <>
        <FlashList
          testID="category-list"
          data={itemsOf(sectionsOf(categories.data))}
          keyExtractor={(item) => item.key}
          getItemType={(item) => item.type}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 112 }}
          refreshing={refreshing}
          onRefresh={refresh}
        />
        <Button
          accessibilityLabel="Nova categoria"
          className="absolute right-5 bottom-10 h-14 w-14 rounded-full bg-brand shadow-lg active:bg-brand-hover"
          onPress={() => openNewCategory()}
        >
          <Icon as={Plus} size={28} className="text-brand-foreground" />
        </Button>
      </>
    );
  };

  return <View className="flex-1 bg-background">{body()}</View>;
};
