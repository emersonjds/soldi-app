import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { offerReminders } from "@/features/bill-reminders/model";
import { parseBillPrefill } from "@/features/edit-bill/model";
import { EditBillSheet } from "@/features/edit-bill/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

const close = () => (router.canGoBack() ? router.back() : router.replace("/bills"));

export default function NewBillScreen() {
  const locked = useLockStore((state) => state.locked);
  const prefill = parseBillPrefill(useLocalSearchParams());
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <EditBillSheet
        prefill={prefill}
        onClose={close}
        onCreated={() => {
          close();
          void offerReminders().catch(() => undefined);
        }}
      />
      <PrivacyCover />
    </>
  );
}
