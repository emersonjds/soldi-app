import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";

import { useSession } from "@/entities/session/model";
import palette from "@/shared/config/palette.json";

export default function Index() {
  const { data: session, isLoading } = useSession();

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={palette.brand} />
      </View>
    );
  }

  return <Redirect href={session ? "/(tabs)/month" : "/(auth)/sign-in"} />;
}
