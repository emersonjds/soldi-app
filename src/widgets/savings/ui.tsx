import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Check, PiggyBank } from "lucide-react-native";
import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";

import { cofrinhoName, useCofrinhos } from "@/entities/cofrinho/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import type { Schemas } from "@/shared/api/client";
import { dayMonth, monthShort, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { formatPct } from "@/shared/lib/percent";
import { cents, fromCents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Money } from "@/shared/ui/money";
import { Progress } from "@/shared/ui/progress";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
import { ScreenHeader } from "@/shared/ui/screen-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

import { SavingsYearView } from "./year";

type Cofrinho = Schemas["Cofrinho"];
type Segment = "cofrinhos" | "year";

const SEGMENTS: { value: Segment; label: string }[] = [
  { value: "cofrinhos", label: "Cofrinhos" },
  { value: "year", label: "Meu ano" },
];

const PRIMARY = "h-11 flex-1 rounded-xl bg-brand active:bg-brand-hover";

const createCofrinho = () => router.push("/cofrinhos/new");

/** The server marks `overdue` only with a target. */
const goalCaption = ({ parent, target, deadline, overdue }: Cofrinho) => {
  if (parent) return "Guardado fora dos cofrinhos";
  if (deadline && !target && deadline < todayISO()) return `Prazo vencido em ${monthShort(deadline)}`;
  return deadline && !overdue ? `Até ${monthShort(deadline)}` : "";
};

/** "Faltam" is target − balance in cents; the monthly pace is the server's `monthly_suggestion`. */
const missingCaption = (cofrinho: Cofrinho) => {
  if (!cofrinho.target || cofrinho.done) return "";
  const missing = cents(cofrinho.target) - cents(cofrinho.balance);
  if (missing <= 0) return "";
  const amount = `Faltam ${formatBRL(fromCents(missing))}`;
  if (cofrinho.overdue && cofrinho.deadline) return `${amount} · Prazo vencido em ${monthShort(cofrinho.deadline)}`;
  return cofrinho.monthly_suggestion ? `${amount} · ${formatBRL(cofrinho.monthly_suggestion)}/mês` : amount;
};

const WEEKLY = [
  "todo domingo",
  "toda segunda",
  "toda terça",
  "toda quarta",
  "toda quinta",
  "toda sexta",
  "todo sábado",
];

const contributionCaption = ({ amount, day, every, date }: Schemas["NextContribution"]) => {
  const cadence = {
    day: "todo dia",
    week: WEEKLY[new Date(date).getUTCDay()],
    month: `todo dia ${String(day).padStart(2, "0")}`,
    year: `todo ano em ${dayMonth(date)}`,
  }[every];
  return `Aporte automático: ${formatBRL(amount)} ${cadence}`;
};

const CofrinhoCard = ({ cofrinho }: { cofrinho: Cofrinho }) => {
  const title = cofrinhoName(cofrinho);
  const caption = goalCaption(cofrinho);
  const missing = missingCaption(cofrinho);
  const params = { id: cofrinho.category_id };
  return (
    <Card testID={`cofrinho-${cofrinho.name}`} className="gap-3">
      <View className="flex-row items-center gap-3">
        <CategoryIcon icon={cofrinho.icon} color={cofrinho.color} size={36} />
        <View className="flex-1 gap-0.5">
          <Text className="text-label-md font-semibold text-foreground">{title}</Text>
          {caption ? <Text className="text-caption text-muted-foreground">{caption}</Text> : null}
        </View>
        {cofrinho.done ? (
          <Badge className="flex-row gap-1 bg-income-soft">
            <Icon as={Check} size={12} className="text-income-text" />
            <Text className="text-income-text">Meta batida</Text>
          </Badge>
        ) : null}
      </View>
      {cofrinho.target ? (
        <View className="gap-1">
          {cofrinho.progress_pct ? (
            <Progress
              value={Math.min(Number(cofrinho.progress_pct), 100)}
              className="h-2 bg-muted"
              indicatorClassName="rounded-full bg-brand"
            />
          ) : null}
          <Text className="text-caption text-foreground">
            {`${formatBRL(cofrinho.balance)} de ${formatBRL(cofrinho.target)}${
              cofrinho.progress_pct ? ` · ${formatPct(cofrinho.progress_pct)}` : ""
            }`}
          </Text>
          {missing ? <Text className="text-caption text-muted-foreground">{missing}</Text> : null}
        </View>
      ) : (
        <Money amount={cofrinho.balance} size="card" />
      )}
      {cofrinho.next_contribution ? (
        <Text className="text-caption text-muted-foreground">{contributionCaption(cofrinho.next_contribution)}</Text>
      ) : null}
      <View className="flex-row gap-2">
        <Button
          accessibilityLabel={`Guardar em ${title}`}
          className={PRIMARY}
          onPress={() => router.push({ pathname: "/cofrinhos/[id]/save", params })}
        >
          <Text className="font-semibold text-brand-foreground">Guardar</Text>
        </Button>
        <Button
          variant="outline"
          accessibilityLabel={`Resgatar de ${title}`}
          className="h-11 flex-1 rounded-xl"
          disabled={cents(cofrinho.balance) <= 0}
          onPress={() => router.push({ pathname: "/cofrinhos/[id]/withdraw", params })}
        >
          <Text className="font-semibold">Resgatar</Text>
        </Button>
      </View>
      {cofrinho.parent ? null : (
        <TextLink
          accessibilityLabel={`Movimentos de ${title}`}
          onPress={() => router.push({ pathname: "/cofrinhos/[id]/movements", params })}
        >
          Movimentos
        </TextLink>
      )}
    </Card>
  );
};

const CofrinhosView = ({ month }: { month: string }) => {
  const cofrinhosQuery = useCofrinhos(month);
  if (cofrinhosQuery.isError)
    return <ErrorState error={cofrinhosQuery.error} onRetry={() => void cofrinhosQuery.refetch()} />;
  if (!cofrinhosQuery.data)
    return (
      <View className="gap-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </View>
    );

  const { items, total_saved: totalSaved } = cofrinhosQuery.data;
  const emptyState = (variant: "card-inline" | "full-screen") => (
    <EmptyState
      variant={variant}
      icon={PiggyBank}
      title="Nenhum cofrinho ainda"
      body="Separe dinheiro para um objetivo e veja quanto falta."
      action={{ label: "Criar cofrinho", onPress: createCofrinho }}
    />
  );
  if (items.length === 0) return emptyState("full-screen");

  const goals = items.filter((item) => !item.parent);
  const livre = items.find((item) => item.parent);
  return (
    <>
      <Card className="gap-1">
        <Text className="text-caption text-muted-foreground">Guardado</Text>
        <Money amount={totalSaved} size="hero" />
        <Text className="text-caption text-muted-foreground">
          {`em ${goals.length} ${goals.length === 1 ? "cofrinho" : "cofrinhos"}`}
        </Text>
      </Card>
      {/* ponytail: plain map, user-created cofrinhos stay a few dozen at most; FlashList if that grows */}
      {goals.map((cofrinho) => (
        <CofrinhoCard key={cofrinho.category_id} cofrinho={cofrinho} />
      ))}
      {goals.length === 0 ? <Card>{emptyState("card-inline")}</Card> : null}
      {livre ? <CofrinhoCard cofrinho={livre} /> : null}
      {goals.length > 0 ? (
        <Button variant="outline" className="h-12 rounded-xl" onPress={createCofrinho}>
          <Text className="font-semibold">Criar cofrinho</Text>
        </Button>
      ) : null}
    </>
  );
};

/** Economia: the cofrinhos (balances as of now) or the year's savings, switched in place. */
export const SavingsScreen = () => {
  const { month } = useSelectedMonth();
  const queryClient = useQueryClient();
  const [segment, setSegment] = useState<Segment>("cofrinhos");
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries({ type: "active" });
    setRefreshing(false);
  };
  const changeSegment = (next: string | undefined) => {
    if (next !== "cofrinhos" && next !== "year") return;
    void Haptics.selectionAsync().catch(() => undefined);
    setSegment(next);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Economia" onAvatarPress={() => router.push("/account")} />
      <ScrollView
        testID="savings-scroll"
        contentContainerClassName="grow gap-3 px-4 pt-4 pb-6"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColorClassName="accent-brand" />
        }
      >
        <ToggleGroup
          type="single"
          value={segment}
          onValueChange={changeSegment}
          className="flex-row gap-1 rounded-xl bg-muted p-1"
        >
          {SEGMENTS.map((option) => (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              className={cn("h-11 flex-1 rounded-lg", segment === option.value ? "bg-brand" : "bg-transparent")}
            >
              <Text
                className={cn(
                  "text-sm leading-5 font-semibold",
                  segment === option.value ? "text-brand-foreground" : "text-foreground",
                )}
              >
                {option.label}
              </Text>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {segment === "cofrinhos" ? <CofrinhosView month={month} /> : <SavingsYearView />}
      </ScrollView>
    </SafeAreaView>
  );
};
