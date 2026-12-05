import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { MoveCofrinhoById } from "@/features/move-cofrinho/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function WithdrawFromCofrinhoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <MoveCofrinhoById
        cofrinhoId={id}
        action="withdraw"
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/savings"))}
      />
      <PrivacyCover />
    </>
  );
}
