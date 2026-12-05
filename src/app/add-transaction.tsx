import { Redirect, router } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { AddTransactionSheet } from "@/features/add-transaction/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function AddTransactionScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <AddTransactionSheet
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/month"))}
        onConvert={(prefill) => router.replace({ pathname: "/bills/new", params: prefill })}
      />
      <PrivacyCover />
    </>
  );
}
