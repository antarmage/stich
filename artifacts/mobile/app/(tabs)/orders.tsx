import { useListOrders } from "@workspace/api-client-react";
import type { Order } from "@workspace/api-client-react";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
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

import { EmptyState, FAB, FilterChip, LoadingState, StatusBadge } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

const ORDER_FILTERS = [
  { label: "All", value: "" },
  { label: "Received", value: "received" },
  { label: "Cutting", value: "cutting" },
  { label: "Stitching", value: "stitching" },
  { label: "Ready", value: "ready" },
  { label: "Delivered", value: "delivered" },
];

const KANBAN_COLUMNS = ["received", "cutting", "stitching", "finishing", "ready"];

type ViewMode = "list" | "board";

export default function OrdersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("list");

  const isOwner = user?.role === "owner";
  const isReceptionist = user?.role === "receptionist";
  const isTailor = !isOwner && !isReceptionist;

  const { data, isLoading, refetch, isRefetching } = useListOrders({
    limit: 100,
    ...(isTailor && user?.id ? { assignedStaffId: user.id } : {}),
  });

  const allOrders = data?.data ?? [];
  const filteredOrders = statusFilter
    ? allOrders.filter((o) => o.status === statusFilter)
    : allOrders;

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  // ─── Shared order card ───────────────────────────────────────────────────
  const OrderCard = ({ item, compact = false }: { item: Order; compact?: boolean }) => {
    const isOverdue =
      item.promisedDeliveryDate &&
      new Date(item.promisedDeliveryDate) < new Date() &&
      item.status !== "delivered" &&
      item.status !== "cancelled";

    return (
      <Pressable
        onPress={() => router.push(`/orders/${item.id}`)}
        style={({ pressed }) => [
          styles.card,
          compact && styles.cardCompact,
          {
            backgroundColor: colors.card,
            borderColor: isOverdue ? "#FCA5A5" : colors.border,
            borderRadius: colors.radius,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
        testID={`order-card-${item.id}`}
      >
        {!compact && (
          <View style={styles.cardTop}>
            <View style={styles.cardTopLeft}>
              <Text style={[styles.orderNum, { color: colors.foreground }]}>{item.orderNumber}</Text>
              <StatusBadge status={item.priority} size="sm" />
            </View>
            <StatusBadge status={item.status} />
          </View>
        )}
        {compact && (
          <Text style={[styles.orderNum, { color: colors.foreground, marginBottom: 2 }]}>
            {item.orderNumber}
          </Text>
        )}
        <Text style={[styles.customerName, { color: colors.foreground, fontSize: compact ? 13 : 15 }]}>
          {item.customerName}
        </Text>
        <Text style={[styles.garmentType, { color: colors.mutedForeground, fontSize: compact ? 11 : 13 }]}>
          {item.garmentType}
        </Text>
        {!compact && (
          <View style={styles.cardBottom}>
            {item.promisedDeliveryDate && (
              <Text style={[styles.dateText, { color: isOverdue ? "#DC2626" : colors.mutedForeground }]}>
                {isOverdue ? "⚠ " : ""}
                {new Date(item.promisedDeliveryDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
              </Text>
            )}
            {item.assignedStaffName && (
              <Text style={[styles.staffText, { color: colors.mutedForeground }]}>
                {item.assignedStaffName}
              </Text>
            )}
          </View>
        )}
        {compact && item.totalAmount != null && (
          <Text style={[styles.amount, { color: colors.accent, fontSize: 12 }]}>
            ₹{item.totalAmount.toLocaleString("en-IN")}
          </Text>
        )}
      </Pressable>
    );
  };

  // ─── Kanban Board ────────────────────────────────────────────────────────
  const KanbanBoard = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.kanban}
    >
      {KANBAN_COLUMNS.map((col) => {
        const colOrders = allOrders.filter((o) => o.status === col);
        return (
          <View key={col} style={[styles.kanbanCol, { backgroundColor: colors.secondary, borderRadius: colors.radius }]}>
            <View style={styles.kanbanHeader}>
              <Text style={[styles.kanbanTitle, { color: colors.foreground }]}>
                {col.charAt(0).toUpperCase() + col.slice(1)}
              </Text>
              <View style={[styles.kanbanCount, { backgroundColor: colors.primary }]}>
                <Text style={[styles.kanbanCountText, { color: colors.primaryForeground }]}>
                  {colOrders.length}
                </Text>
              </View>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={styles.kanbanCards}>
              {colOrders.length === 0 ? (
                <View style={styles.kanbanEmpty}>
                  <Feather name="inbox" size={20} color={colors.mutedForeground} />
                  <Text style={[styles.kanbanEmptyText, { color: colors.mutedForeground }]}>Empty</Text>
                </View>
              ) : (
                colOrders.map((order) => (
                  <OrderCard key={order.id} item={order} compact />
                ))
              )}
            </ScrollView>
          </View>
        );
      })}
    </ScrollView>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>
          {isTailor ? "My Work" : "Orders"}
        </Text>
        <View style={styles.headerRight}>
          <Text style={[styles.count, { color: colors.mutedForeground }]}>
            {data?.total ?? 0}
          </Text>
          {/* View toggle */}
          <Pressable
            onPress={() => setViewMode(viewMode === "list" ? "board" : "list")}
            style={[
              styles.toggleBtn,
              { backgroundColor: colors.secondary, borderRadius: 8, borderColor: colors.border },
            ]}
          >
            <Feather
              name={viewMode === "list" ? "trello" : "list"}
              size={16}
              color={colors.foreground}
            />
          </Pressable>
        </View>
      </View>

      {/* Filter chips — only in list view */}
      {viewMode === "list" && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {ORDER_FILTERS.map((f) => (
            <FilterChip
              key={f.value}
              label={f.label}
              active={statusFilter === f.value}
              onPress={() => setStatusFilter(f.value)}
            />
          ))}
        </ScrollView>
      )}

      {/* Content */}
      {isLoading ? (
        <LoadingState />
      ) : viewMode === "board" ? (
        <KanbanBoard />
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <OrderCard item={item} />}
          contentContainerStyle={[styles.list, filteredOrders.length === 0 && styles.listEmpty]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="clipboard"
              title="No orders found"
              message={
                statusFilter
                  ? `No ${statusFilter} orders at the moment`
                  : "Create your first order to get started"
              }
            />
          }
          scrollEnabled={!!filteredOrders.length}
          showsVerticalScrollIndicator={false}
        />
      )}

      {!isTailor && <FAB onPress={() => router.push("/orders/new")} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  title: { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: -0.8 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  count: { fontSize: 14, fontFamily: "Inter_400Regular" },
  toggleBtn: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  filters: { paddingHorizontal: 16, gap: 8, paddingBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 120, gap: 10 },
  listEmpty: { flex: 1 },
  card: { padding: 14, borderWidth: 1, gap: 4 },
  cardCompact: { padding: 10, gap: 2, marginBottom: 8 },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  cardTopLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  orderNum: { fontSize: 14, fontFamily: "Inter_700Bold" },
  customerName: { fontFamily: "Inter_600SemiBold" },
  garmentType: { fontFamily: "Inter_400Regular" },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  dateText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  staffText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  amount: { fontFamily: "Inter_700Bold", marginTop: 4 },
  // Kanban
  kanban: { padding: 16, paddingBottom: 120, gap: 12, alignItems: "flex-start" },
  kanbanCol: { width: 200, maxHeight: 600, padding: 12 },
  kanbanHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  kanbanTitle: { fontSize: 14, fontFamily: "Inter_700Bold" },
  kanbanCount: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  kanbanCountText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  kanbanCards: { flex: 1 },
  kanbanEmpty: { alignItems: "center", paddingVertical: 24, gap: 6 },
  kanbanEmptyText: { fontSize: 12, fontFamily: "Inter_400Regular" },
});
