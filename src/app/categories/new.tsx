import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { EditCategorySheet } from "@/features/edit-category/ui";
import type { Schemas } from "@/shared/api/client";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

const KINDS: Schemas["CategoryKind"][] = ["income", "bill", "daily"];

export default function NewCategoryScreen() {
  const { kind, parentId } = useLocalSearchParams<{ kind?: string; parentId?: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <EditCategorySheet
        initialKind={KINDS.find((candidate) => candidate === kind)}
        initialParentId={parentId}
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/categories"))}
      />
      <PrivacyCover />
    </>
  );
}
