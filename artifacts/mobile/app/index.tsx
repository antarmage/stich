import { Redirect } from "expo-router";
import { View } from "react-native";

import { useAuth } from "@/context/AuthContext";

export default function Index() {
  const { token, isLoaded } = useAuth();

  if (!isLoaded) return <View style={{ flex: 1 }} />;

  if (token) return <Redirect href="/(tabs)/" />;
  return <Redirect href="/(auth)/login" />;
}
