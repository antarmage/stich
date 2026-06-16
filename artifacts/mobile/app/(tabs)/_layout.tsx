import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs, useRouter } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import { SymbolView } from "expo-symbols";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { Platform, StyleSheet, View, useColorScheme } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

function useRoleFlags() {
  const { user } = useAuth();
  const isOwner = user?.role === "owner";
  const isReceptionist = user?.role === "receptionist";
  const isEmbroidery = user?.role === "embroidery";
  const isTailor = !isOwner && !isReceptionist && !isEmbroidery;
  return { isOwner, isReceptionist, isTailor, isEmbroidery };
}

function TailorTabLayout() {
  const colors = useColors();
  const colorScheme = useColorScheme();
  const safeAreaInsets = useSafeAreaInsets();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          ...(isWeb ? {} : { position: "absolute" }),
          backgroundColor: isIOS ? "transparent" : colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
          paddingBottom: isWeb ? 0 : safeAreaInsets.bottom,
          ...(isWeb ? { height: 64 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : null,
      }}
    >
      {/* Tailor sees: Home | My Jobs | History | Profile */}
      <Tabs.Screen
        name="scan"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="house" tintColor={color} size={24} />
            ) : (
              <Feather name="home" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="work"
        options={{
          title: "My Jobs",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="list.clipboard" tintColor={color} size={24} />
            ) : (
              <Feather name="clipboard" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "History",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="clock" tintColor={color} size={24} />
            ) : (
              <Feather name="clock" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="person.circle" tintColor={color} size={24} />
            ) : (
              <Feather name="user" size={22} color={color} />
            ),
        }}
      />
      {/* Hide all other tabs */}
      <Tabs.Screen name="index"           options={{ href: null }} />
      <Tabs.Screen name="orders"          options={{ href: null }} />
      <Tabs.Screen name="customers"       options={{ href: null }} />
      <Tabs.Screen name="invoices"        options={{ href: null }} />
      <Tabs.Screen name="staff"           options={{ href: null }} />
      <Tabs.Screen name="settings"        options={{ href: null }} />
      <Tabs.Screen name="embroidery-home" options={{ href: null }} />
      <Tabs.Screen name="embroidery-work" options={{ href: null }} />
    </Tabs>
  );
}

function EmbroideryTabLayout() {
  const colors = useColors();
  const colorScheme = useColorScheme();
  const safeAreaInsets = useSafeAreaInsets();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";

  const GOLD = "#C8963E";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: GOLD,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          ...(isWeb ? {} : { position: "absolute" }),
          backgroundColor: isIOS ? "transparent" : colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
          paddingBottom: isWeb ? 0 : safeAreaInsets.bottom,
          ...(isWeb ? { height: 64 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : null,
      }}
    >
      {/* Embroidery: Home | My Work | History | Profile */}
      <Tabs.Screen
        name="embroidery-home"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="house" tintColor={color} size={24} />
            ) : (
              <Feather name="home" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="embroidery-work"
        options={{
          title: "My Work",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="scissors" tintColor={color} size={24} />
            ) : (
              <Feather name="scissors" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "History",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="clock" tintColor={color} size={24} />
            ) : (
              <Feather name="clock" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="person.circle" tintColor={color} size={24} />
            ) : (
              <Feather name="user" size={22} color={color} />
            ),
        }}
      />
      {/* Hide all other tabs */}
      <Tabs.Screen name="scan"          options={{ href: null }} />
      <Tabs.Screen name="work"          options={{ href: null }} />
      <Tabs.Screen name="index"         options={{ href: null }} />
      <Tabs.Screen name="orders"        options={{ href: null }} />
      <Tabs.Screen name="customers"     options={{ href: null }} />
      <Tabs.Screen name="invoices"      options={{ href: null }} />
      <Tabs.Screen name="staff"         options={{ href: null }} />
      <Tabs.Screen name="settings"      options={{ href: null }} />
    </Tabs>
  );
}

function NativeTabLayout() {
  const { isOwner, isReceptionist } = useRoleFlags();
  const showCustomers = isOwner || isReceptionist;
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "house", selected: "house.fill" }} />
        <Label>Dashboard</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="orders">
        <Icon sf={{ default: "list.clipboard", selected: "list.clipboard.fill" }} />
        <Label>Orders</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="work">
        <Icon sf={{ default: "scissors", selected: "scissors" }} />
        <Label>Production</Label>
      </NativeTabs.Trigger>
      {showCustomers && (
        <NativeTabs.Trigger name="customers">
          <Icon sf={{ default: "person.2", selected: "person.2.fill" }} />
          <Label>Customers</Label>
        </NativeTabs.Trigger>
      )}
      <NativeTabs.Trigger name="more">
        <Icon sf={{ default: "ellipsis", selected: "ellipsis" }} />
        <Label>More</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function OwnerTabLayout() {
  const colors = useColors();
  const colorScheme = useColorScheme();
  const safeAreaInsets = useSafeAreaInsets();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  const { isOwner, isReceptionist } = useRoleFlags();
  const showCustomers = isOwner || isReceptionist;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          ...(isWeb ? {} : { position: "absolute" }),
          backgroundColor: isIOS ? "transparent" : colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
          paddingBottom: isWeb ? 0 : safeAreaInsets.bottom,
          ...(isWeb ? { height: 64 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
          ) : null,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="house" tintColor={color} size={24} />
            ) : (
              <Feather name="home" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="list.clipboard" tintColor={color} size={24} />
            ) : (
              <MaterialCommunityIcons name="clipboard-list-outline" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="work"
        options={{
          title: "Production",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="scissors" tintColor={color} size={24} />
            ) : (
              <MaterialCommunityIcons name="scissors-cutting" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="customers"
        options={{
          title: "Customers",
          href: showCustomers ? undefined : null,
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="person.2" tintColor={color} size={24} />
            ) : (
              <Feather name="users" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: "More",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="ellipsis" tintColor={color} size={24} />
            ) : (
              <Feather name="more-horizontal" size={22} color={color} />
            ),
        }}
      />
      {/* Hidden — accessible via More screen or other roles */}
      <Tabs.Screen name="invoices"        options={{ href: null }} />
      <Tabs.Screen name="staff"           options={{ href: null }} />
      <Tabs.Screen name="scan"            options={{ href: null }} />
      <Tabs.Screen name="settings"        options={{ href: null }} />
      <Tabs.Screen name="history"         options={{ href: null }} />
      <Tabs.Screen name="embroidery-home" options={{ href: null }} />
      <Tabs.Screen name="embroidery-work" options={{ href: null }} />
    </Tabs>
  );
}

export default function TabLayout() {
  const { token, isLoaded } = useAuth();
  const router = useRouter();
  const colors = useColors();
  const { isTailor, isEmbroidery } = useRoleFlags();

  useEffect(() => {
    if (!isLoaded) return;
    if (!token) {
      router.replace("/(auth)/login");
    }
  }, [token, isLoaded, router]);

  if (!isLoaded || !token) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  if (isEmbroidery) {
    return <EmbroideryTabLayout />;
  }

  if (isTailor) {
    return <TailorTabLayout />;
  }

  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <OwnerTabLayout />;
}
