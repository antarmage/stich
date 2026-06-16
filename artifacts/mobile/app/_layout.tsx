import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { setBaseUrl } from "@workspace/api-client-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { TrialExpiredScreen, useTrialExpired } from "@/components/TrialGate";

// Set API base URL for Expo (runs outside web proxy)
if (process.env["EXPO_PUBLIC_DOMAIN"]) {
  setBaseUrl(`https://${process.env["EXPO_PUBLIC_DOMAIN"]}`);
}

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

/**
 * Global auth guard — runs in every screen.
 * Public routes: /(auth)/* and /track/*
 * Everything else requires a valid token.
 */
function AuthGate() {
  const { token, isLoaded } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded) return;
    const isPublicRoute =
      segments[0] === "(auth)" || segments[0] === "track";
    if (!token && !isPublicRoute) {
      router.replace("/(auth)/login");
    }
  }, [token, isLoaded, segments, router]);

  return null;
}

function TrialGuard({ children }: { children: React.ReactNode }) {
  const { token, isLoaded } = useAuth();
  const trialExpired = useTrialExpired();
  if (!isLoaded || !token) return <>{children}</>;
  if (trialExpired) return <TrialExpiredScreen />;
  return <>{children}</>;
}

function RootLayoutNav() {
  return (
    <TrialGuard>
      {/* Auth gate protects all routes outside (auth) and track/ */}
      <AuthGate />
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {/* Order screens */}
        <Stack.Screen
          name="orders/[id]"
          options={{ title: "Order Details", headerBackTitle: "Back" }}
        />
        <Stack.Screen
          name="orders/new"
          options={{ title: "New Order", presentation: "modal", headerBackTitle: "Cancel" }}
        />
        {/* Customer screens */}
        <Stack.Screen
          name="customers/[id]"
          options={{ title: "Customer", headerBackTitle: "Back" }}
        />
        <Stack.Screen
          name="customers/new"
          options={{ title: "New Customer", presentation: "modal", headerBackTitle: "Cancel" }}
        />
        {/* Invoice screens */}
        <Stack.Screen
          name="invoices/[id]"
          options={{ title: "Invoice", headerBackTitle: "Back" }}
        />
        {/* Inventory */}
        <Stack.Screen name="inventory" options={{ headerShown: false }} />
        {/* Public order tracking — no auth required */}
        <Stack.Screen name="track/[orderNumber]" options={{ headerShown: false }} />
      </Stack>
    </TrialGuard>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <AuthProvider>
                <RootLayoutNav />
              </AuthProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
