import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";

function daysLeft(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

export function TrialExpiredScreen() {
  const { user, clearAuth } = useAuth();
  const trialEndsAt = user?.trialEndsAt ?? null;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.logo}>
          <Feather name="scissors" size={28} color="#C8963E" />
        </View>

        <View style={styles.lockBadge}>
          <Feather name="lock" size={20} color="#EF4444" />
        </View>

        <Text style={styles.title}>Free trial ended</Text>
        <Text style={styles.sub}>
          Your 14-day free trial expired on{" "}
          <Text style={styles.bold}>{trialEndsAt ? formatDate(trialEndsAt) : "—"}</Text>.
        </Text>
        <Text style={styles.sub}>
          Contact us to activate your subscription and continue using StitchFlow.
        </Text>

        <View style={styles.featureBox}>
          <Text style={styles.featureLabel}>STILL WAITING FOR YOU</Text>
          {["All orders & customers", "Production floor & stages", "Invoices & revenue", "Staff management"].map(f => (
            <View key={f} style={styles.featureRow}>
              <View style={styles.dot} />
              <Text style={styles.featureText}>{f}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={styles.ctaBtn}
          onPress={() => Linking.openURL("mailto:hello@stitchflow.app?subject=Activate subscription")}
          activeOpacity={0.85}
        >
          <Feather name="mail" size={15} color="#fff" />
          <Text style={styles.ctaText}>Contact us to subscribe</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => void clearAuth()} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

export function useTrialExpired(): boolean {
  const { user } = useAuth();
  const trialEndsAt = user?.trialEndsAt ?? null;
  if (!trialEndsAt) return false;
  return daysLeft(trialEndsAt) <= 0;
}

export function useTrialDaysLeft(): number | null {
  const { user } = useAuth();
  const trialEndsAt = user?.trialEndsAt ?? null;
  if (!trialEndsAt) return null;
  return Math.max(0, daysLeft(trialEndsAt));
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8F6F3" },
  container: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  logo: {
    width: 64, height: 64, borderRadius: 18,
    backgroundColor: "#1C2B4A",
    alignItems: "center", justifyContent: "center",
    marginBottom: 20,
  },
  lockBadge: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: "#FEE2E2",
    alignItems: "center", justifyContent: "center",
    marginBottom: 16,
  },
  title: { fontSize: 22, fontWeight: "700", color: "#1C2B4A", marginBottom: 8, textAlign: "center" },
  sub: { fontSize: 13, color: "#6B7280", textAlign: "center", lineHeight: 20, marginBottom: 6 },
  bold: { fontWeight: "600", color: "#1C2B4A" },
  featureBox: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 16,
    width: "100%",
    marginTop: 20,
    marginBottom: 24,
  },
  featureLabel: { fontSize: 10, fontWeight: "700", color: "#9CA3AF", letterSpacing: 0.8, marginBottom: 10 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#C8963E" },
  featureText: { fontSize: 13, color: "#1C2B4A" },
  ctaBtn: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "#1C2B4A",
    paddingVertical: 14, paddingHorizontal: 24,
    borderRadius: 14, width: "100%", justifyContent: "center",
    marginBottom: 12,
  },
  ctaText: { color: "#fff", fontWeight: "600", fontSize: 14 },
  logoutBtn: { paddingVertical: 8 },
  logoutText: { color: "#9CA3AF", fontSize: 13 },
});
