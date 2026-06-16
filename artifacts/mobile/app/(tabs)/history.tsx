import { Feather } from "@expo/vector-icons";
import { useListOrders } from "@workspace/api-client-react";
import type { Order } from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

const GARMENT_PALETTES: Record<string, { bg: string; fg: string }> = {
  saree:    { bg: "#FFE4E6", fg: "#BE123C" },
  lehenga:  { bg: "#EDE9FE", fg: "#6D28D9" },
  kurti:    { bg: "#D1FAE5", fg: "#065F46" },
  blouse:   { bg: "#FEF9C3", fg: "#854D0E" },
  sherwani: { bg: "#DBEAFE", fg: "#1E40AF" },
  salwar:   { bg: "#FCE7F3", fg: "#9D174D" },
  suit:     { bg: "#E0F2FE", fg: "#075985" },
  kurta:    { bg: "#FFF7ED", fg: "#9A3412" },
};

function garmentPalette(t: string) {
  const key = t.toLowerCase().split(/\s+/)[0] ?? "";
  return GARMENT_PALETTES[key] ?? { bg: "#F3F4F6", fg: "#374151" };
}

function HistoryCard({ order }: { order: Order }) {
  const colors = useColors();
  const router = useRouter();
  const palette = garmentPalette(order.garmentType);
  const initials = order.garmentType.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const completedDate = order.actualCompletionDate
    ? new Date(order.actualCompletionDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : null;

  return (
    <Pressable
      onPress={() => router.push(`/track/${order.orderNumber}`)}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={[styles.garmentThumb, { backgroundColor: palette.bg }]}>
        <Text style={[styles.garmentInitial, { color: palette.fg }]}>{initials}</Text>
      </View>
      <View style={styles.cardInfo}>
        <View style={styles.cardRow}>
          <Text style={[styles.orderNum, { color: colors.foreground }]}>{order.orderNumber}</Text>
          <View style={styles.readyBadge}>
            <Feather name="check-circle" size={12} color="#16A34A" />
            <Text style={styles.readyText}>Ready</Text>
          </View>
        </View>
        <Text style={[styles.customerName, { color: colors.foreground }]}>{order.customerName}</Text>
        <Text style={[styles.garmentType, { color: colors.mutedForeground }]}>{order.garmentType}</Text>
        {completedDate && (
          <Text style={[styles.completedDate, { color: colors.mutedForeground }]}>
            Completed {completedDate}
          </Text>
        )}
      </View>
      <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
    </Pressable>
  );
}

export default function HistoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 24 : insets.bottom + 80;

  const { data, isLoading, refetch, isRefetching } = useListOrders({
    ...(user?.id ? { assignedStaffId: user.id } : {}),
    status: "ready",
    limit: 30,
  });

  const orders = data?.data ?? [];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>History</Text>
        {orders.length > 0 && (
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            {orders.length} completed
          </Text>
        )}
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading…</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={item => String(item.id)}
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: bottomPad },
            orders.length === 0 && styles.listEmpty,
          ]}
          renderItem={({ item }) => <HistoryCard order={item} />}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="clock" size={40} color={colors.mutedForeground} style={{ opacity: 0.4 }} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No completed jobs yet</Text>
              <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>
                Jobs you complete will appear here
              </Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  title:    { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: -0.8 },
  subtitle: { fontSize: 14, fontFamily: "Inter_400Regular" },
  list:     { paddingHorizontal: 16, gap: 10, paddingTop: 4 },
  listEmpty: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  garmentThumb: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  garmentInitial: { fontSize: 15, fontFamily: "Inter_700Bold" },
  cardInfo: { flex: 1, gap: 2 },
  cardRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 1 },
  orderNum: { fontSize: 13, fontFamily: "Inter_700Bold" },
  readyBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#DCFCE7", paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  readyText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#16A34A" },
  customerName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  garmentType:  { fontSize: 12, fontFamily: "Inter_400Regular" },
  completedDate: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60, gap: 10 },
  emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  emptySub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", paddingHorizontal: 40 },
});
