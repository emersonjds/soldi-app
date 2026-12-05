import { Redirect, router } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { CreateCofrinhoSheet } from "@/features/create-cofrinho/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function NewCofrinhoScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <CreateCofrinhoSheet onClose={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/savings"))} />
      <PrivacyCover />
    </>
  );
}
