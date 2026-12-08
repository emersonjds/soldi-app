import { Redirect, router, useLocalSearchParams } from "expo-router";

import { usePendingPickStore } from "@/entities/category/pending-pick";
import { useLockStore } from "@/entities/session/lock";
import { EditCategorySheet } from "@/features/edit-category/ui";
import type { Schemas } from "@/shared/api/client";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

const KINDS: Schemas["CategoryKind"][] = ["income", "bill", "daily"];

export default function NewCategoryScreen() {
  const { kind, parentId, name, pick } = useLocalSearchParams<{
    kind?: string;
    parentId?: string;
    name?: string;
    pick?: string;
  }>();
  const locked = useLockStore((state) => state.locked);
  const offer = usePendingPickStore((state) => state.offer);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <EditCategorySheet
        initialKind={KINDS.find((candidate) => candidate === kind)}
        initialParentId={parentId}
        initialName={name}
        onSaved={pick === "1" ? (saved) => offer({ categoryId: saved.id, kind: saved.kind }) : undefined}
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/categories"))}
      />
      <PrivacyCover />
    </>
  );
}
