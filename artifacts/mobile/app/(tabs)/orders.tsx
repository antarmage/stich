import { useListOrders } from "@workspace/api-client-react";
import type { Order } from "@workspace/api-client-react";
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
import { useColors } from "@/hooks/useColors";

const ORDER_FILTERS = [
  { label: "All", value: "" },
  { label: "Received", value: "received" },
  { label: "Cutting", value: "cutting" },
  { label: "Stitching", value: "stitching" },
  { label: "Ready", value: "ready" },
  { label: "Delivered", value: "delivered" },
];

export default function OrdersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState("");

  const { data, isLoading, refetch, isRefetching } = useListOrders(
    statusFilter ? { status: statusFilter, limit: 50 } : { limit: 50 },
  );

  const orders = data?.data ?? [];
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const renderOrder = ({ item }: { item: Order }) => {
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
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
        testID={`order-card-${item.id}`}
      >
        <View style={styles.cardTop}>
          <View style={styles.cardTopLeft}>
            <Text style={[styles.orderNum, { color: colors.foreground }]}>
              {item.orderNumber}
            </Text>
            <StatusBadge status={item.priority} size="sm" />
          </View>
          <StatusBadge status={item.status} />
        </View>

        <Text style={[styles.customerName, { color: colors.foreground }]}>{item.customerName}</Text>
        <Text style={[styles.garmentType, { color: colors.mutedForeground }]}>{item.garmentType}</Text>

        <View style={styles.cardBottom}>
          {item.promisedDeliveryDate && (
            <View style={styles.dateRow}>
              <Text
                style={[
                  styles.dateText,
                  { color: isOverdue ? "#DC2626" : colors.mutedForeground },
                ]}
              >
                {isOverdue ? "⚠ " : ""}Delivery:{" "}
                {new Date(item.promisedDeliveryDate).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}
              </Text>
            </View>
          )}
          {item.assignedStaffName && (
            <Text style={[styles.staffText, { color: colors.mutedForeground }]}>
              {item.assignedStaffName}
            </Text>
          )}
        </View>

        {item.totalAmount != null && (
          <Text style={[styles.amount, { color: colors.accent }]}>
            ₹{item.totalAmount.toLocaleString("en-IN")}
          </Text>
        )}
      </Pressable>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Orders</Text>
        <Text style={[styles.count, { color: colors.mutedForeground }]}>
          {data?.total ?? 0} total
        </Text>
      </View>

      {/* Filter chips */}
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

      {/* List */}
      {isLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderOrder}
          contentContainerStyle={[
            styles.list,
            orders.length === 0 && styles.listEmpty,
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
              icon="clipboard"
              title="No orders found"
              message={
                statusFilter
                  ? `No ${statusFilter} orders at the moment`
                  : "Create your first order to get started"
              }
            />
          }
          scrollEnabled={!!orders.length}
          showsVerticalScrollIndicator={false}
        />
      )}

      <FAB onPress={() => router.push("/orders/new")} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  title: { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: -0.8 },
  count: { fontSize: 14, fontFamily: "Inter_400Regular" },
  filters: { paddingHorizontal: 16, gap: 8, paddingBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 120, gap: 10 },
  listEmpty: { flex: 1 },
  card: { padding: 14, borderWidth: 1, gap: 4 },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  cardTopLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  orderNum: { fontSize: 14, fontFamily: "Inter_700Bold" },
  customerName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  garmentType: { fontSize: 13, fontFamily: "Inter_400Regular" },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  dateText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  staffText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  amount: { fontSize: 15, fontFamily: "Inter_700Bold", marginTop: 6 },
});
