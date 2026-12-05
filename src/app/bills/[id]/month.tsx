import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { MonthAmountById } from "@/features/edit-bill/this-month";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function BillMonthScreen() {
  const { id, month } = useLocalSearchParams<{ id: string; month: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <MonthAmountById
        billId={id}
        month={month}
        onClose={() => (router.canGoBack() ? router.back() : router.replace("/bills"))}
      />
      <PrivacyCover />
    </>
  );
}
