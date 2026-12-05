import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { EditCardById } from "@/features/edit-card/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function EditCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <EditCardById
        id={id}
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/cards"))}
        onDeleted={() => router.dismissTo("/cards")}
      />
      <PrivacyCover />
    </>
  );
}
