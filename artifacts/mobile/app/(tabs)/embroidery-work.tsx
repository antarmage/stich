import { Feather } from "@expo/vector-icons";
import { useListOrders } from "@workspace/api-client-react";
import type { Order } from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

const GOLD = "#C8963E";
const GOLD_LIGHT = "#FEF3C7";

const ALL_FILTERS = [
  { label: "All", value: "" },
  { label: "Intake",    value: "intake" },
  { label: "Cutting",   value: "cutting" },
  { label: "Stitching", value: "stitching" },
  { label: "Trial",     value: "trial" },
  { label: "Finishing", value: "finishing" },
  { label: "Ready",     value: "ready" },
];

const STATUS_LABEL: Record<string, string> = {
  intake: "Intake", cutting: "Cutting", stitching: "Stitching",
  trial: "Trial", finishing: "Finishing", ready: "Ready", cancelled: "Cancelled",
};
const STATUS_PROGRESS: Record<string, number> = {
  intake: 5, cutting: 35, stitching: 60, trial: 75, finishing: 85, ready: 100, cancelled: 0,
};

function garmentInitials(t: string) {
  return t.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
}

function JobRow({ order }: { order: Order }) {
  const colors = useColors();
  const router = useRouter();
  const progress = STATUS_PROGRESS[order.status] ?? 10;
  const label = STATUS_LABEL[order.status] ?? order.status;
  const isReady = order.status === "ready";
  const isUrgent = !isReady && order.promisedDeliveryDate
    ? (new Date(order.promisedDeliveryDate).getTime() - Date.now()) < 2 * 24 * 60 * 60 * 1000
    : false;

  let dueText = "";
  if (order.promisedDeliveryDate) {
    const d = new Date(order.promisedDeliveryDate);
    dueText = `${d.getDate()} ${d.toLocaleString("en-IN", { month: "short" })} ${d.getFullYear()}`;
  }

  return (
    <Pressable
      onPress={() => router.push(`/track/${order.orderNumber}`)}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.card,
          borderColor: isUrgent ? GOLD : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={[styles.rowThumb, { backgroundColor: GOLD_LIGHT }]}>
        <Text style={[styles.rowThumbText, { color: GOLD }]}>{garmentInitials(order.garmentType)}</Text>
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={[styles.rowOrderNum, { color: colors.mutedForeground }]}>{order.orderNumber}</Text>
          <View style={[styles.statusBadge, { backgroundColor: isReady ? "#DCFCE7" : GOLD + "18" }]}>
            {isReady && <Feather name="check-circle" size={10} color="#16A34A" />}
            <Text style={[styles.statusBadgeText, { color: isReady ? "#16A34A" : GOLD }]}>{label}</Text>
          </View>
        </View>
        <Text style={[styles.rowCustomer, { color: colors.foreground }]}>{order.customerName}</Text>
        <Text style={[styles.rowGarment, { color: colors.mutedForeground }]}>{order.garmentType}</Text>
        <View style={styles.rowProgressRow}>
          <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
            <View style={[styles.progressFill, { width: `${progress}%` as `${number}%`, backgroundColor: isReady ? "#16A34A" : GOLD }]} />
          </View>
          <Text style={[styles.progressPct, { color: colors.mutedForeground }]}>{progress}%</Text>
        </View>
        {dueText ? (
          <Text style={[styles.rowDue, { color: isUrgent ? GOLD : colors.mutedForeground }]}>
            {isUrgent ? "⚠ " : ""}Due: {dueText}
          </Text>
        ) : null}
      </View>
      <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
    </Pressable>
  );
}

export default function EmbroideryWorkScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [activeFilter, setActiveFilter] = useState("");
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 24 : insets.bottom + 80;

  const { data, isLoading, refetch, isRefetching } = useListOrders({
    ...(user?.id ? { assignedStaffId: user.id } : {}),
    ...(activeFilter ? { status: activeFilter as Order["status"] } : {}),
    limit: 50,
  });

  const orders = data?.data ?? [];
  const activeCount = useMemo(() => orders.filter(o => o.status !== "cancelled" && o.status !== "ready").length, [orders]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <View>
          <Text style={[styles.title, { color: colors.foreground }]}>My Work</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            {activeCount} active jobs
          </Text>
        </View>
        <View style={[styles.goldTag, { backgroundColor: GOLD }]}>
          <Feather name="scissors" size={14} color="#fff" />
          <Text style={styles.goldTagText}>Embroidery</Text>
        </View>
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
        style={styles.filterRow}
      >
        {ALL_FILTERS.map(f => {
          const isActive = f.value === activeFilter;
          return (
            <Pressable
              key={f.value}
              onPress={() => setActiveFilter(f.value)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: isActive ? GOLD : colors.card,
                  borderColor: isActive ? GOLD : colors.border,
                },
              ]}
            >
              <Text style={[styles.filterChipText, { color: isActive ? "#fff" : colors.foreground }]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Job list */}
      <FlatList
        data={orders}
        keyExtractor={item => String(item.id)}
        style={{ flex: 1 }}
        contentContainerStyle={[styles.list, { paddingBottom: bottomPad }, orders.length === 0 && styles.listEmpty]}
        renderItem={({ item }) => <JobRow order={item} />}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={GOLD} />
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.center}>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Loading…</Text>
            </View>
          ) : (
            <View style={styles.center}>
              <Feather name="inbox" size={40} color={colors.mutedForeground} style={{ opacity: 0.4 }} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No jobs found</Text>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                {activeFilter ? "Try a different filter" : "No jobs assigned yet"}
              </Text>
            </View>
          )
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: -0.8 },
  subtitle: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  goldTag: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  goldTagText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#fff" },
  filterRow: { flexShrink: 0, marginBottom: 8 },
  filterScroll: { paddingHorizontal: 16, gap: 8, paddingBottom: 4 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  filterChipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  list: { paddingHorizontal: 16, gap: 10, paddingTop: 4 },
  listEmpty: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", borderRadius: 16, borderWidth: 1.5, padding: 14, gap: 12 },
  rowThumb: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rowThumbText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  rowBody: { flex: 1, gap: 2 },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rowOrderNum: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  statusBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  rowCustomer: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  rowGarment: { fontSize: 12, fontFamily: "Inter_400Regular" },
  rowProgressRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  progressTrack: { flex: 1, height: 5, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: 5, borderRadius: 3 },
  progressPct: { fontSize: 11, fontFamily: "Inter_500Medium", width: 32, textAlign: "right" },
  rowDue: { fontSize: 11, fontFamily: "Inter_500Medium", marginTop: 2 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60, gap: 10 },
  emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
});
