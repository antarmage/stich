import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

const NAVY = "#1C2B4A";

interface NavRowProps {
  icon: React.ReactNode;
  label: string;
  sub?: string;
  onPress: () => void;
  accent?: string;
}

function NavRow({ icon, label, sub, onPress, accent }: NavRowProps) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.card, opacity: pressed ? 0.82 : 1 },
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: (accent ?? NAVY) + "14" }]}>
        {icon}
      </View>
      <View style={styles.rowBody}>
        <Text style={[styles.rowLabel, { color: colors.foreground }]}>{label}</Text>
        {sub ? <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>{sub}</Text> : null}
      </View>
      <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

export default function MoreScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, clearAuth } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const isOwner = user?.role === "owner";

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 14 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>More</Text>
      </View>

      {/* User card */}
      <View style={[styles.userCard, { backgroundColor: NAVY }]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.name ?? "U").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
          </Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{user?.name ?? "—"}</Text>
          <Text style={styles.userRole}>{user?.role ?? ""}{user?.tenantName ? ` · ${user.tenantName}` : ""}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>MANAGE</Text>

        {isOwner && (
          <NavRow
            icon={<Feather name="file-text" size={18} color="#0369A1" />}
            label="Invoices"
            sub="Billing & payments"
            accent="#0369A1"
            onPress={() => router.push("/(tabs)/invoices")}
          />
        )}

        {isOwner && (
          <NavRow
            icon={<MaterialCommunityIcons name="account-hard-hat-outline" size={18} color="#1C2B4A" />}
            label="Staff"
            sub="Manage your team"
            accent="#1C2B4A"
            onPress={() => router.push("/(tabs)/staff")}
          />
        )}

        <NavRow
          icon={<Feather name="settings" size={18} color="#374151" />}
          label="Settings"
          sub="Shop preferences"
          accent="#374151"
          onPress={() => router.push("/(tabs)/settings")}
        />
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>ACCOUNT</Text>

        <NavRow
          icon={<Feather name="log-out" size={18} color="#DC2626" />}
          label="Sign out"
          accent="#DC2626"
          onPress={() => {
            void clearAuth().then(() => router.replace("/(auth)/login"));
          }}
        />
      </View>

      <Text style={[styles.version, { color: colors.mutedForeground }]}>StitchFlow v1.0</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.8,
    color: NAVY,
  },
  userCard: {
    marginHorizontal: 16,
    borderRadius: 18,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 22,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  userInfo: { flex: 1 },
  userName: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  userRole: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.65)",
    marginTop: 2,
    textTransform: "capitalize",
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 20,
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
    marginBottom: 4,
    paddingLeft: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 14,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: { flex: 1 },
  rowLabel: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  rowSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  version: {
    textAlign: "center",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 8,
  },
});
