import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { EditBillById } from "@/features/edit-bill/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function EditBillScreen() {
  const { id, month } = useLocalSearchParams<{ id: string; month?: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <EditBillById
        id={id}
        month={month}
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/bills"))}
      />
      <PrivacyCover />
    </>
  );
}
