import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { EditBillSheet } from "@/features/edit-bill/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function NewBillScreen() {
  const locked = useLockStore((state) => state.locked);
  const prefill = useLocalSearchParams<{ amount?: string; categoryId?: string }>();
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <EditBillSheet
        prefill={prefill}
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/bills"))}
      />
      <PrivacyCover />
    </>
  );
}
