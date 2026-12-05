import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { PayBillById } from "@/features/pay-bill/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function PayBillScreen() {
  const { id, month } = useLocalSearchParams<{ id: string; month: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <PayBillById
        billId={id}
        month={month}
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/month"))}
      />
      <PrivacyCover />
    </>
  );
}
