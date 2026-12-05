import { Redirect, router, useLocalSearchParams } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { EditTransactionById, TransactionNotFound } from "@/features/edit-transaction/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

const MONTH_SHAPE = /^\d{4}-\d{2}$/;

export default function EditTransactionScreen() {
  const { id, month } = useLocalSearchParams<{ id: string; month?: string }>();
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  const onClose = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/month"));
  return (
    <>
      {month && MONTH_SHAPE.test(month) ? (
        <EditTransactionById id={id} month={month} onClose={onClose} />
      ) : (
        <TransactionNotFound onClose={onClose} />
      )}
      <PrivacyCover />
    </>
  );
}
