import { PiggyBank } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmptyState } from "@/shared/ui/empty-state";
import { ScreenHeader } from "@/shared/ui/screen-header";

// ponytail: placeholder until SOLM-36 builds Cofrinhos and Meu ano.
export default function SavingsScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Economia" />
      <EmptyState icon={PiggyBank} title="Em breve" body="Aqui você vai ver seus cofrinhos e o seu ano." />
    </SafeAreaView>
  );
}
