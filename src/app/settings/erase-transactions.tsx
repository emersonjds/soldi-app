import { Redirect, router } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { EraseTransactionsSheet } from "@/features/erase-transactions/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function EraseTransactionsScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <EraseTransactionsSheet
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/settings"))}
      />
      <PrivacyCover />
    </>
  );
}
