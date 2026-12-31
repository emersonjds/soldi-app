import { CalendarClock, Check, Clock, Lock, LockOpen, Receipt } from "lucide-react-native";
import { ActivityIndicator, View } from "react-native";

import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Chip } from "@/shared/ui/chip";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { SEGMENT_GROUP, segmentItem, segmentText, ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

import type { FaturaStatus } from "./fatura";
import { useCards } from "./model";

const BALANCE = "saldo";

type PayWithProps = { value: string; onChange: (cardId: string) => void };

/** Saldo or a live card (D28; the API lists no archived card); `""` is Saldo. No card, no field (D25). */
export const PayWith = ({ value, onChange }: PayWithProps) => {
  const cards = (useCards().data ?? []).filter((card) => card.active);
  if (cards.length === 0) return null;
  const options = [{ id: BALANCE, name: "Saldo" }, ...cards];
  const selected = value || BALANCE;
  const pick = (choice: string | undefined) => {
    if (choice) onChange(choice === BALANCE ? "" : choice);
  };
  return (
    <View className="gap-2">
      <Text className="text-label-md font-semibold text-foreground">Pagar com</Text>
      {options.length <= 4 ? (
        <ToggleGroup type="single" value={selected} onValueChange={pick} className={SEGMENT_GROUP}>
          {options.map((option) => (
            <ToggleGroupItem key={option.id} value={option.id} className={segmentItem(selected === option.id)}>
              <Text numberOfLines={1} className={segmentText(selected === option.id)}>
                {option.name}
              </Text>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : (
        <View className="flex-row flex-wrap gap-2">
          {options.map((option) => (
            <Chip
              key={option.id}
              label={option.name}
              selected={selected === option.id}
              onPress={() => pick(option.id)}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const STATUS_TONE = {
  Aberta: { icon: LockOpen, badge: "bg-tier-yellow-soft", text: "text-tier-yellow-foreground" },
  Fechada: { icon: Lock, badge: "bg-tier-light-red-soft", text: "text-tier-light-red-foreground" },
  Paga: { icon: Check, badge: "bg-tier-green-soft", text: "text-tier-green-foreground" },
  Vencida: { icon: Clock, badge: "bg-expense-soft", text: "text-expense-text" },
} as const;

const SCHEDULED_TONE = { icon: CalendarClock, badge: "bg-muted", text: "text-primary" } as const;

const hasOwnTone = (status: FaturaStatus): status is keyof typeof STATUS_TONE => status in STATUS_TONE;

/** Always icon + word, never color alone. */
export const FaturaStatusPill = ({ status }: { status: FaturaStatus }) => {
  const tone = hasOwnTone(status) ? STATUS_TONE[status] : SCHEDULED_TONE;
  return (
    <Badge
      accessible
      accessibilityLabel={`Fatura ${status.toLowerCase()}`}
      className={cn("border-transparent px-2.5 py-1", tone.badge)}
    >
      <Icon as={tone.icon} size={12} className={tone.text} />
      <Text className={cn("text-label-sm font-semibold", tone.text)}>{status}</Text>
    </Badge>
  );
};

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
