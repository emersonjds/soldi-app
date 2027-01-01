import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { AddTransactionSheet } from "@/features/add-transaction/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function AddTransactionScreen() {
  const { cardId } = useLocalSearchParams<{ cardId?: string | string[] }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <AddTransactionSheet
        key={String(cardId)}
        initialCardId={typeof cardId === "string" ? cardId : undefined}
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/month"))}
        onConvert={(prefill) => router.replace({ pathname: "/bills/new", params: prefill })}
      />
      <PrivacyCover />
    </>
  );
}
