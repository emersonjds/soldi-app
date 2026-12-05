import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { EditCategoryById } from "@/features/edit-category/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function EditCategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <EditCategoryById id={id} onClose={() => (router.canGoBack() ? router.back() : router.replace("/categories"))} />
      <PrivacyCover />
    </>
  );
}
