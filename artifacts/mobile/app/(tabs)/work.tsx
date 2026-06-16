import { Feather } from "@expo/vector-icons";
import { useListOrders } from "@workspace/api-client-react";
import type { Order } from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React from "react";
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

import { EmptyState, LoadingState } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

const ACTIVE_STATUSES = ["received", "pending", "cutting", "stitching", "finishing", "in_progress"];
const IN_PROGRESS_STATUSES = ["cutting", "stitching", "finishing", "in_progress"];
const PENDING_STATUSES = ["received", "pending"];

const STAGE_COLOR: Record<string, { bg: string; text: string }> = {
  received:    { bg: "#F3F4F6", text: "#6B7280" },
  pending:     { bg: "#F3F4F6", text: "#6B7280" },
  in_progress: { bg: "#DBEAFE", text: "#1D4ED8" },
  cutting:     { bg: "#FEF3C7", text: "#92400E" },
  stitching:   { bg: "#EDE9FE", text: "#5B21B6" },
  finishing:   { bg: "#FFF7ED", text: "#C2410C" },
  delivered:   { bg: "#D1FAE5", text: "#065F46" },
};

function WorkCard({ order, onPress }: { order: Order; onPress: () => void }) {
  const colors = useColors();
  const stageColor = STAGE_COLOR[order.status] ?? { bg: "#F3F4F6", text: "#6B7280" };
  const isOverdue =
    order.promisedDeliveryDate &&
    new Date(order.promisedDeliveryDate) < new Date() &&
    !["delivered", "cancelled"].includes(order.status);
  const dueDate = order.promisedDeliveryDate
    ? new Date(order.promisedDeliveryDate).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      })
    : null;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: isOverdue ? "#FCA5A5" : colors.border,
          borderRadius: colors.radius,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.cardTop}>
        <View style={styles.cardLeft}>
          <Text style={[styles.garment, { color: colors.foreground }]}>{order.garmentType}</Text>
          <Text style={[styles.customer, { color: colors.mutedForeground }]}>
            {order.customerName}
          </Text>
        </View>
        <View style={[styles.stagePill, { backgroundColor: stageColor.bg }]}>
          <Text style={[styles.stageText, { color: stageColor.text }]}>
            {order.status.replace(/_/g, " ")}
          </Text>
        </View>
      </View>

      <View style={styles.cardBottom}>
        <Text style={[styles.orderNum, { color: colors.mutedForeground }]}>
          {order.orderNumber}
        </Text>
        {dueDate && (
          <View style={styles.dueRow}>
            <Feather
              name="clock"
              size={11}
              color={isOverdue ? "#DC2626" : colors.mutedForeground}
            />
            <Text style={[styles.dueText, { color: isOverdue ? "#DC2626" : colors.mutedForeground }]}>
              {isOverdue ? "Overdue · " : "Due "}
              {dueDate}
            </Text>
          </View>
        )}
      </View>

      {order.priority === "urgent" && (
        <View style={styles.urgentBar}>
          <Feather name="alert-triangle" size={10} color="#fff" />
          <Text style={styles.urgentText}>URGENT</Text>
        </View>
      )}
    </Pressable>
  );
}

export default function WorkScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const { data, isLoading, refetch, isRefetching } = useListOrders(
    user?.id ? { limit: 100, assignedStaffId: user.id } : { limit: 0 }
  );

  const allOrders = data?.data ?? [];
  const activeOrders = allOrders.filter((o) => ACTIVE_STATUSES.includes(o.status));
  const totalAssigned = activeOrders.length;
  const pendingCount = activeOrders.filter((o) => PENDING_STATUSES.includes(o.status)).length;
  const inProgressCount = activeOrders.filter((o) => IN_PROGRESS_STATUSES.includes(o.status)).length;
  const overdueCount = activeOrders.filter(
    (o) => o.promisedDeliveryDate && new Date(o.promisedDeliveryDate) < new Date()
  ).length;

  const sorted = [...activeOrders].sort((a, b) => {
    const aOver = a.promisedDeliveryDate && new Date(a.promisedDeliveryDate) < new Date() ? 1 : 0;
    const bOver = b.promisedDeliveryDate && new Date(b.promisedDeliveryDate) < new Date() ? 1 : 0;
    const aUrg = a.priority === "urgent" ? 1 : 0;
    const bUrg = b.priority === "urgent" ? 1 : 0;
    return bOver - aOver || bUrg - aUrg;
  });

  const StatBox = ({
    label,
    value,
    accent,
  }: {
    label: string;
    value: number;
    accent?: string;
  }) => (
    <View
      style={[
        styles.statBox,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radius,
        },
      ]}
    >
      <Text style={[styles.statValue, { color: accent ?? colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <View>
          <Text style={[styles.title, { color: colors.foreground }]}>Production</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            {user?.name ?? "Tailor"} · {user?.role}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/(tabs)/scan")}
          style={[styles.scanBtn, { backgroundColor: colors.primary }]}
        >
          <Feather name="maximize" size={16} color="#fff" />
        </Pressable>
      </View>

      {/* Stats row */}
      <View style={styles.statsRow}>
        <StatBox label="Assigned" value={totalAssigned} />
        <StatBox label="Pending" value={pendingCount} accent={pendingCount > 0 ? "#F59E0B" : undefined} />
        <StatBox label="In Progress" value={inProgressCount} accent={inProgressCount > 0 ? "#1D4ED8" : undefined} />
        {overdueCount > 0 && (
          <StatBox label="Overdue" value={overdueCount} accent="#DC2626" />
        )}
      </View>

      {/* Order list */}
      {isLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <WorkCard
              order={item}
              onPress={() => router.push(`/orders/${item.id}`)}
            />
          )}
          contentContainerStyle={[
            styles.list,
            sorted.length === 0 && styles.listEmpty,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="check-circle"
              title="All done!"
              message="No active orders assigned to you"
            />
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
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  title: { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: -0.8 },
  subtitle: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  scanBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 16,
    flexWrap: "wrap",
  },
  statBox: {
    flex: 1,
    minWidth: 70,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  statValue: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2, textAlign: "center" },
  list: { paddingHorizontal: 16, paddingBottom: 120, gap: 10 },
  listEmpty: { flex: 1 },
  card: { padding: 14, borderWidth: 1, gap: 8 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  cardLeft: { flex: 1 },
  garment: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  customer: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  stagePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  stageText: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "capitalize" },
  cardBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  orderNum: { fontSize: 11, fontFamily: "Inter_400Regular" },
  dueRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  dueText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  urgentBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#DC2626",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    alignSelf: "flex-start",
  },
  urgentText: { color: "#fff", fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
});
