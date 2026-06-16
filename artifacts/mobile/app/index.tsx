import { Redirect } from "expo-router";
import { View } from "react-native";

import { useAuth } from "@/context/AuthContext";

export default function Index() {
  const { token, user, isLoaded } = useAuth();

  if (!isLoaded) return <View style={{ flex: 1 }} />;

  if (token) {
    const isOwner = user?.role === "owner";
    const isReceptionist = user?.role === "receptionist";
    const isTailor = !isOwner && !isReceptionist;
    return <Redirect href={isTailor ? "/(tabs)/scan" : "/(tabs)"} />;
  }

  return <Redirect href="/(auth)/login" />;
}
