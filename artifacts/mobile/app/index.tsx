import { Redirect } from "expo-router";
import { View } from "react-native";

import { useAuth } from "@/context/AuthContext";

export default function Index() {
  const { token, user, isLoaded } = useAuth();

  if (!isLoaded) return <View style={{ flex: 1 }} />;

  if (token) {
    const isOwner = user?.role === "owner";
    const isReceptionist = user?.role === "receptionist";
    const isEmbroidery = user?.role === "embroidery";
    const isTailor = !isOwner && !isReceptionist && !isEmbroidery;
    if (isEmbroidery) return <Redirect href="/(tabs)/embroidery-home" />;
    if (isTailor) return <Redirect href="/(tabs)/scan" />;
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href="/(auth)/login" />;
}
