import { router } from "expo-router";
import { type LucideIcon, PiggyBank, ReceiptText, TrendingDown, TrendingUp } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { BackHandler, FlatList, useWindowDimensions, View } from "react-native";

import { useMarkTourSeen } from "@/entities/session/model";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
import { Text } from "@/shared/ui/text";
import { useToastStore } from "@/shared/ui/undo-toast";

type Page = { title: string; text: string; icon: LucideIcon };

const PAGES: Page[] = [
  { title: "Entradas", text: "Lance o que entra. O saldo de cada dia se atualiza sozinho.", icon: TrendingUp },
  { title: "Saídas", text: "Contas fixas e gastos do dia, cada um no seu lugar.", icon: ReceiptText },
  { title: "Projeção", text: "Se um dia vai ficar no vermelho, você fica sabendo antes.", icon: TrendingDown },
  { title: "Economia", text: "Separe dinheiro em cofrinhos e veja quanto falta.", icon: PiggyBank },
];

const LAST = PAGES.length - 1;

const openMonth = () => router.replace("/(tabs)/month");

/** Four swipe cards; the first run records itself once and opens Mês, a replay goes back where it came from. */
export const WelcomeTour = ({ replay }: { replay: boolean }) => {
  const { width } = useWindowDimensions();
  const markTourSeen = useMarkTourSeen();
  const firstRun = !replay;
  const pages = useRef<FlatList<Page>>(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!firstRun) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => subscription.remove();
  }, [firstRun]);

  const finish = () => {
    if (firstRun)
      markTourSeen.mutate(undefined, {
        onSettled: openMonth,
        onError: () =>
          useToastStore
            .getState()
            .show({ message: "Não foi possível salvar. O tour pode aparecer de novo.", tone: "error" }),
      });
    else if (router.canGoBack()) router.back();
    else openMonth();
  };

  const next = () => {
    pages.current?.scrollToIndex({ index: page + 1 });
    setPage(page + 1);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="h-14 flex-row items-center justify-end px-2">
        <Button
          variant="ghost"
          className="h-11"
          accessibilityLabel="Pular"
          disabled={markTourSeen.isPending}
          onPress={finish}
        >
          <Text className="text-body-lg font-semibold text-muted-foreground">Pular</Text>
        </Button>
      </View>
      <FlatList
        ref={pages}
        testID="tour-pages"
        data={PAGES}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.title}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onMomentumScrollEnd={(event) => setPage(Math.round(event.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={{ width }} className="justify-center gap-8 px-5">
            <Card className="h-64 items-center justify-center">
              <View className="size-24 items-center justify-center rounded-3xl bg-brand-soft">
                <Icon as={item.icon} size={48} className="text-brand" />
              </View>
            </Card>
            <View className="gap-3">
              <Text role="heading" className="text-center text-headline-lg font-bold text-foreground">
                {item.title}
              </Text>
              <Text className="text-center text-body-lg text-muted-foreground">{item.text}</Text>
            </View>
          </View>
        )}
      />
      <View className="gap-6 px-5 pt-4 pb-4">
        <View
          accessible
          accessibilityLabel={`Página ${page + 1} de ${PAGES.length}`}
          className="flex-row justify-center gap-1.5"
        >
          {PAGES.map((item, index) => (
            <View key={item.title} className={cn("h-2 w-2 rounded-full bg-border", index === page && "w-6 bg-brand")} />
          ))}
        </View>
        <Button
          accessibilityLabel={page === LAST ? "Começar" : "Próximo"}
          disabled={markTourSeen.isPending}
          className="h-13 rounded-[14px] bg-brand active:bg-brand-hover"
          onPress={page === LAST ? finish : next}
        >
          <Text className="text-base leading-6 font-semibold text-brand-foreground">
            {page === LAST ? "Começar" : "Próximo"}
          </Text>
        </Button>
      </View>
    </SafeAreaView>
  );
};
