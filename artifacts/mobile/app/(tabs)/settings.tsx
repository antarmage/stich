import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Divider } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, clearAuth } = useAuth();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await clearAuth();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  const QUICK_LINKS = [
    {
      icon: "file-text" as const,
      label: "Invoices & Billing",
      subtitle: "View and manage all invoices",
      onPress: () => router.push("/(tabs)/invoices"),
      tint: "#C8963E",
    },
    {
      icon: "package" as const,
      label: "Inventory",
      subtitle: "Track fabrics and materials",
      onPress: () => router.push("/inventory"),
      tint: "#0369A1",
    },
  ];

  const MENU_ITEMS = [
    {
      icon: "bell" as const,
      label: "Notifications",
      subtitle: "Manage your alerts",
      onPress: () => {},
    },
    {
      icon: "help-circle" as const,
      label: "Help & Support",
      subtitle: "Get help or report an issue",
      onPress: () => {},
    },
    {
      icon: "info" as const,
      label: "About StitchFlow",
      subtitle: "Version 1.0.0",
      onPress: () => {},
    },
  ];

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 16, paddingBottom: bottomPad + 80 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.foreground }]}>More</Text>

      {/* User Card */}
      <View
        style={[
          styles.userCard,
          { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
        ]}
      >
        <View style={[styles.userAvatar, { backgroundColor: colors.primary }]}>
          <Text style={[styles.userAvatarText, { color: colors.primaryForeground }]}>
            {(user?.name ?? "U").charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={[styles.userName, { color: colors.foreground }]}>{user?.name ?? "User"}</Text>
          <Text style={[styles.userEmail, { color: colors.mutedForeground }]}>{user?.email ?? ""}</Text>
          <View style={[styles.rolePill, { backgroundColor: colors.accent + "20" }]}>
            <Text style={[styles.roleText, { color: colors.accent }]}>
              {user?.role?.toUpperCase() ?? "STAFF"}
            </Text>
          </View>
        </View>
      </View>

      {/* Shop Info */}
      {user?.tenantName && (
        <View style={[styles.shopCard, { backgroundColor: colors.primary, borderRadius: colors.radius }]}>
          <Feather name="scissors" size={18} color={colors.primaryForeground} style={{ opacity: 0.7 }} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.shopLabel, { color: colors.primaryForeground, opacity: 0.7 }]}>Shop</Text>
            <Text style={[styles.shopName, { color: colors.primaryForeground }]}>{user.tenantName}</Text>
          </View>
        </View>
      )}

      {/* Quick Links */}
      <View
        style={[
          styles.menuSection,
          { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
        ]}
      >
        <Text style={[styles.groupLabel, { color: colors.mutedForeground }]}>QUICK ACCESS</Text>
        {QUICK_LINKS.map((item, idx) => (
          <View key={item.label}>
            {idx > 0 && <Divider />}
            <Pressable
              onPress={item.onPress}
              style={({ pressed }) => [styles.menuItem, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={[styles.menuIconBox, { backgroundColor: item.tint + "18" }]}>
                <Feather name={item.icon} size={17} color={item.tint} />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuLabel, { color: colors.foreground }]}>{item.label}</Text>
                <Text style={[styles.menuSubtitle, { color: colors.mutedForeground }]}>{item.subtitle}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </Pressable>
          </View>
        ))}
      </View>

      {/* App Settings */}
      <View
        style={[
          styles.menuSection,
          { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
        ]}
      >
        <Text style={[styles.groupLabel, { color: colors.mutedForeground }]}>APP SETTINGS</Text>
        {MENU_ITEMS.map((item, idx) => (
          <View key={item.label}>
            {idx > 0 && <Divider />}
            <Pressable
              onPress={item.onPress}
              style={({ pressed }) => [styles.menuItem, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={[styles.menuIconBox, { backgroundColor: colors.muted }]}>
                <Feather name={item.icon} size={17} color={colors.foreground} />
              </View>
              <View style={styles.menuText}>
                <Text style={[styles.menuLabel, { color: colors.foreground }]}>{item.label}</Text>
                <Text style={[styles.menuSubtitle, { color: colors.mutedForeground }]}>{item.subtitle}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </Pressable>
          </View>
        ))}
      </View>

      {/* Logout */}
      <Pressable
        onPress={handleLogout}
        style={({ pressed }) => [
          styles.logoutBtn,
          { backgroundColor: "#FEE2E2", borderRadius: colors.radius, opacity: pressed ? 0.8 : 1 },
        ]}
        testID="logout-button"
      >
        <Feather name="log-out" size={18} color="#B91C1C" />
        <Text style={styles.logoutText}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 16 },
  title: { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: -0.8, marginBottom: 4 },
  userCard: {
    borderWidth: 1,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  userAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  userAvatarText: { fontSize: 22, fontFamily: "Inter_700Bold" },
  userInfo: { flex: 1, gap: 2 },
  userName: { fontSize: 17, fontFamily: "Inter_700Bold" },
  userEmail: { fontSize: 13, fontFamily: "Inter_400Regular" },
  rolePill: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 4,
  },
  roleText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  shopCard: { padding: 16, flexDirection: "row", alignItems: "center" },
  shopLabel: { fontSize: 11, fontFamily: "Inter_500Medium" },
  shopName: { fontSize: 16, fontFamily: "Inter_700Bold" },
  menuSection: { borderWidth: 1, overflow: "hidden" },
  groupLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  menuIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  menuText: { flex: 1 },
  menuLabel: { fontSize: 15, fontFamily: "Inter_500Medium" },
  menuSubtitle: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 15,
  },
  logoutText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#B91C1C" },
});
