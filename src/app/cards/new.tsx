import { Redirect, router } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { offerReminders } from "@/features/bill-reminders/model";
import { EditCardSheet } from "@/features/edit-card/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

const close = () => (router.canGoBack() ? router.back() : router.replace("/cards"));

export default function NewCardScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <EditCardSheet
        onClose={close}
        onDeleted={close}
        onCreated={() => {
          close();
          void offerReminders().catch(() => undefined);
        }}
      />
      <PrivacyCover />
    </>
  );
}
