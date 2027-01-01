import { CalendarClock, Check, Receipt } from "lucide-react-native";
import { ActivityIndicator, View } from "react-native";

import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Chip } from "@/shared/ui/chip";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { SEGMENT_GROUP, segmentItem, segmentText, ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

import { BankMark } from "./bank-mark";
import type { FaturaStatus } from "./fatura";
import { useCards } from "./model";

const BALANCE = "saldo";

const markOf = ({ id, name }: { id: string; name: string }) =>
  id === BALANCE ? null : <BankMark name={name} size="chip" />;

/** Without `onNewCard` there is no link when there is no card. */
type PayWithProps = { value: string; onChange: (cardId: string) => void; onNewCard?: () => void };

/** Saldo or a live card (D28, D71; the API lists no archived card); `""` is Saldo. */
export const PayWith = ({ value, onChange, onNewCard }: PayWithProps) => {
  const cards = useCards().data?.filter((card) => card.active);
  if (!cards) return null;
  if (cards.length === 0)
    return onNewCard ? <TextLink onPress={onNewCard}>Pagou no cartão? Cadastrar cartão</TextLink> : null;
  const options = [{ id: BALANCE, name: "Saldo" }, ...cards];
  const selected = value || BALANCE;
  const pick = (choice: string | undefined) => {
    if (choice) onChange(choice === BALANCE ? "" : choice);
  };
  return (
    <View className="gap-2">
      <Text className="text-label-md font-semibold text-foreground">Pagar com</Text>
      {options.length <= 3 ? (
        <ToggleGroup type="single" value={selected} onValueChange={pick} className={SEGMENT_GROUP}>
          {options.map((option) => (
            <ToggleGroupItem
              key={option.id}
              value={option.id}
              aria-label={option.name}
              className={cn("gap-1", segmentItem(selected === option.id))}
            >
              {markOf(option)}
              <Text numberOfLines={1} className={cn("shrink", segmentText(selected === option.id))}>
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
              mark={markOf(option)}
              selected={selected === option.id}
              onPress={() => pick(option.id)}
            />
          ))}
        </View>
      )}
      {value ? <Text className="text-caption text-muted-foreground">Sai do saldo só no dia da fatura.</Text> : null}
    </View>
  );
};

const PAID_TONE = { icon: Check, badge: "bg-tier-green-soft", text: "text-tier-green-foreground" } as const;

const SCHEDULED_TONE = { icon: CalendarClock, badge: "bg-muted", text: "text-primary" } as const;

/** Always icon + word, never color alone. */
export const FaturaStatusPill = ({ status }: { status: FaturaStatus }) => {
  const tone = status === "Paga" ? PAID_TONE : SCHEDULED_TONE;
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
