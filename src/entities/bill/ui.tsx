import { Receipt } from "lucide-react-native";
import { ActivityIndicator, View } from "react-native";

import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";

type BillLookupProps = {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  onClose: () => void;
};

const LookupState = ({ query, onClose }: BillLookupProps) => {
  if (query.isPending)
    return <ActivityIndicator accessibilityLabel="Carregando conta" className="flex-1" colorClassName="accent-brand" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <EmptyState
      icon={Receipt}
      title="Conta não encontrada"
      body="Ela pode ter sido apagada."
      action={{ label: "Fechar", onPress: onClose }}
    />
  );
};

/** What a bill form sheet shows until its bill is found: loading, a retry, or gone. */
export const BillLookup = (props: BillLookupProps) => (
  <View className="flex-1 bg-background">
    <LookupState {...props} />
  </View>
);
