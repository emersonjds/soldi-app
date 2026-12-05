import { Redirect } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { CategoryList } from "@/widgets/category-list/ui";

export default function CategoriesScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return <CategoryList />;
}
