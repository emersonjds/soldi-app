import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";

import { homeFor, useSession } from "@/entities/session/model";

export default function Index() {
  const { data: session, isLoading } = useSession();

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator colorClassName="accent-brand" />
      </View>
    );
  }

  return <Redirect href={session ? homeFor(session) : "/(auth)/sign-in"} />;
}
