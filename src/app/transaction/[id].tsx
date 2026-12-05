import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { EditTransactionById } from "@/features/edit-transaction/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function EditTransactionScreen() {
  const { id, month } = useLocalSearchParams<{ id: string; month: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <EditTransactionById
        id={id}
        month={month}
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/month"))}
      />
      <PrivacyCover />
    </>
  );
}
