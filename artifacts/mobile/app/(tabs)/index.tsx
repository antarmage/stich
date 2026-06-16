import { Feather } from "@expo/vector-icons";
import {
  useGetDashboardSummary,
  useGetOrdersAtRisk,
  useGetRecentActivity,
  useListOrders,
} from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, LoadingState, SectionHeader, StatCard, StatusBadge } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const isOwner = user?.role === "owner";
  const isReceptionist = user?.role === "receptionist";
  const isTailor = !isOwner && !isReceptionist;

  const {
    data: summary,
    isLoading: summaryLoading,
    refetch: refetchSummary,
  } = useGetDashboardSummary();

  const {
    data: atRisk,
    isLoading: riskLoading,
    refetch: refetchRisk,
  } = useGetOrdersAtRisk();

  const {
    data: activity,
    isLoading: activityLoading,
    refetch: refetchActivity,
  } = useGetRecentActivity();

  const {
    data: myOrdersData,
    isLoading: myOrdersLoading,
    refetch: refetchMyOrders,
  } = useListOrders(
    isTailor && user?.id ? { limit: 50, assignedStaffId: user.id } : { limit: 0 }
  );

  const refreshing = summaryLoading || riskLoading || activityLoading || myOrdersLoading;
  const onRefresh = () => {
    void refetchSummary();
    void refetchRisk();
    void refetchActivity();
    if (isTailor) void refetchMyOrders();
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const shopName = user?.tenantName ?? "Your Shop";

  const formatCurrency = (v: number) => {
    if (v >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
    if (v >= 1000) return `₹${(v / 1000).toFixed(1)}K`;
    return `₹${v}`;
  };

  const myOrders = myOrdersData?.data ?? [];
  const myActive = myOrders.filter(o => !["delivered", "cancelled"].includes(o.status));
  const myOverdue = myActive.filter(o => o.promisedDeliveryDate && new Date(o.promisedDeliveryDate) < new Date());
  const myDueToday = myActive.filter(o => {
    if (!o.promisedDeliveryDate) return false;
    const d = new Date(o.promisedDeliveryDate);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  });

  const STAGE_COLORS: Record<string, string> = {
    pending: "#9CA3AF", received: "#9CA3AF",
    in_progress: "#3B82F6", cutting: "#F59E0B",
    stitching: "#8B5CF6", finishing: "#C8963E",
    delivered: "#10B981",
  };

  if (isTailor) {
    return (
      <ScrollView
        style={[styles.root, { backgroundColor: colors.background }]}
        contentContainerStyle={[styles.content, { paddingTop: topPad + 16 }]}
        refreshControl={<RefreshControl refreshing={myOrdersLoading} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.greeting, { color: colors.mutedForeground }]}>Logged in as</Text>
            <Text style={[styles.shopName, { color: colors.foreground }]}>{user?.name ?? "Tailor"}</Text>
            <Text style={[styles.roleTag, { color: colors.accent }]}>{user?.role}</Text>
          </View>
          <Pressable
            onPress={() => router.push("/(tabs)/settings")}
            style={[styles.avatarBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.avatarText, { color: colors.primaryForeground }]}>
              {(user?.name ?? "U").charAt(0).toUpperCase()}
            </Text>
          </Pressable>
        </View>

        {/* My quick stats */}
        <View style={styles.statsGrid}>
          <StatCard
            label="Assigned"
            value={myActive.length}
            icon="scissors"
            color={colors.primary}
            onPress={() => router.push("/(tabs)/orders")}
          />
          <StatCard
            label="Overdue"
            value={myOverdue.length}
            icon="alert-circle"
            color={myOverdue.length > 0 ? "#DC2626" : colors.mutedForeground}
            onPress={() => router.push("/(tabs)/orders")}
          />
        </View>

        {/* Due today banner */}
        {myDueToday.length > 0 && (
          <Pressable
            onPress={() => router.push("/(tabs)/orders")}
            style={[styles.overdueBanner, { backgroundColor: "#FEF3C7", borderRadius: colors.radius, marginTop: 10 }]}
          >
            <Feather name="clock" size={16} color="#92400E" />
            <Text style={[styles.overdueText, { color: "#92400E" }]}>
              {myDueToday.length} order{myDueToday.length !== 1 ? "s" : ""} due today
            </Text>
            <Feather name="chevron-right" size={14} color="#92400E" />
          </Pressable>
        )}

        {/* Overdue banner */}
        {myOverdue.length > 0 && (
          <Pressable
            onPress={() => router.push("/(tabs)/orders")}
            style={[styles.overdueBanner, { backgroundColor: "#FEE2E2", borderRadius: colors.radius, marginTop: 8 }]}
          >
            <Feather name="alert-circle" size={16} color="#B91C1C" />
            <Text style={styles.overdueText}>
              {myOverdue.length} order{myOverdue.length !== 1 ? "s" : ""} overdue
            </Text>
            <Feather name="chevron-right" size={14} color="#B91C1C" />
          </Pressable>
        )}

        {/* My work queue */}
        <View style={styles.section}>
          <SectionHeader
            title="My Work Queue"
            action={
              <Pressable onPress={() => router.push("/(tabs)/orders")}>
                <Text style={[styles.seeAll, { color: colors.accent }]}>See all</Text>
              </Pressable>
            }
          />
          {myOrdersLoading ? (
            <LoadingState />
          ) : myActive.length === 0 ? (
            <EmptyState icon="check-circle" title="All caught up!" message="No active orders assigned to you" />
          ) : (
            myActive.slice(0, 8).map((order) => {
              const isOverdue = order.promisedDeliveryDate && new Date(order.promisedDeliveryDate) < new Date();
              const stageColor = STAGE_COLORS[order.status] ?? "#9CA3AF";
              return (
                <Pressable
                  key={order.id}
                  onPress={() => router.push(`/orders/${order.id}`)}
                  style={({ pressed }) => [
                    styles.riskCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: isOverdue ? "#FCA5A5" : colors.border,
                      borderRadius: colors.radius,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <View style={styles.riskTop}>
                    <Text style={[styles.riskOrder, { color: colors.foreground }]}>
                      {order.garmentType}
                    </Text>
                    <View style={[styles.stagePill, { backgroundColor: stageColor + "22" }]}>
                      <View style={[styles.stageDot, { backgroundColor: stageColor }]} />
                      <Text style={[styles.stageText, { color: stageColor }]}>
                        {order.status.replace("_", " ")}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.riskCustomer, { color: colors.mutedForeground }]}>
                    {order.customerName} · {order.orderNumber}
                  </Text>
                  {order.promisedDeliveryDate && (
                    <Text style={[styles.riskDate, { color: isOverdue ? "#DC2626" : colors.mutedForeground }]}>
                      {isOverdue ? "⚠ " : ""}Due {new Date(order.promisedDeliveryDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </Text>
                  )}
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: topPad + 16 }]}
      refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} tintColor={colors.primary} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.greeting, { color: colors.mutedForeground }]}>Welcome back,</Text>
          <Text style={[styles.shopName, { color: colors.foreground }]}>{shopName}</Text>
        </View>
        <Pressable
          onPress={() => router.push("/(tabs)/settings")}
          style={[styles.avatarBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.avatarText, { color: colors.primaryForeground }]}>
            {(user?.name ?? "U").charAt(0).toUpperCase()}
          </Text>
        </Pressable>
      </View>

      {/* Stats Grid */}
      {summaryLoading ? (
        <LoadingState />
      ) : (
        <>
          <View style={styles.statsGrid}>
            <StatCard
              label="Active Orders"
              value={summary?.activeOrders ?? 0}
              icon="shopping-bag"
              color={colors.primary}
              onPress={() => router.push("/(tabs)/orders")}
            />
            <StatCard
              label="Customers"
              value={summary?.totalCustomers ?? 0}
              icon="users"
              color="#7C3AED"
              onPress={() => router.push("/(tabs)/customers")}
            />
          </View>
          <View style={[styles.statsGrid, { marginTop: 10 }]}>
            <StatCard
              label="Today's Revenue"
              value={formatCurrency(summary?.todayRevenue ?? 0)}
              icon="trending-up"
              color={colors.accent}
              onPress={() => router.push("/(tabs)/invoices")}
            />
            <StatCard
              label="Low Stock"
              value={summary?.lowStockCount ?? 0}
              icon="alert-triangle"
              color={summary?.lowStockCount ? "#DC2626" : colors.mutedForeground}
            />
          </View>

          {/* Overdue Banner */}
          {(summary?.overdueOrders ?? 0) > 0 && (
            <Pressable
              onPress={() => router.push("/(tabs)/orders")}
              style={[styles.overdueBanner, { backgroundColor: "#FEE2E2", borderRadius: colors.radius }]}
            >
              <Feather name="alert-circle" size={16} color="#B91C1C" />
              <Text style={styles.overdueText}>
                {summary?.overdueOrders} order{summary?.overdueOrders !== 1 ? "s" : ""} overdue — tap to review
              </Text>
              <Feather name="chevron-right" size={14} color="#B91C1C" />
            </Pressable>
          )}
        </>
      )}

      {/* Orders at Risk */}
      <View style={styles.section}>
        <SectionHeader
          title="At Risk"
          action={
            atRisk && atRisk.length > 0 ? (
              <Pressable onPress={() => router.push("/(tabs)/orders")}>
                <Text style={[styles.seeAll, { color: colors.accent }]}>See all</Text>
              </Pressable>
            ) : null
          }
        />
        {riskLoading ? (
          <LoadingState />
        ) : !atRisk || atRisk.length === 0 ? (
          <EmptyState icon="check-circle" title="No at-risk orders" message="Everything is on track" />
        ) : (
          atRisk.slice(0, 5).map((order) => (
            <Pressable
              key={order.id}
              onPress={() => router.push(`/orders/${order.id}`)}
              style={({ pressed }) => [
                styles.riskCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderRadius: colors.radius,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <View style={styles.riskTop}>
                <Text style={[styles.riskOrder, { color: colors.foreground }]}>
                  {order.orderNumber}
                </Text>
                <StatusBadge status={order.status} size="sm" />
              </View>
              <Text style={[styles.riskCustomer, { color: colors.mutedForeground }]}>
                {order.customerName} · {order.garmentType}
              </Text>
              {order.promisedDeliveryDate && (
                <Text style={[styles.riskDate, { color: "#DC2626" }]}>
                  Due {new Date(order.promisedDeliveryDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </Text>
              )}
            </Pressable>
          ))
        )}
      </View>

      {/* Recent Activity */}
      <View style={styles.section}>
        <SectionHeader title="Recent Activity" />
        {activityLoading ? (
          <LoadingState />
        ) : !activity || activity.length === 0 ? (
          <EmptyState icon="activity" title="No recent activity" />
        ) : (
          <View
            style={[
              styles.activityList,
              { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
            ]}
          >
            {activity.slice(0, 6).map((item, idx) => (
              <View key={item.id}>
                <View style={styles.activityItem}>
                  <View style={[styles.activityDot, { backgroundColor: colors.accent }]} />
                  <View style={styles.activityBody}>
                    <Text style={[styles.activityDesc, { color: colors.foreground }]}>
                      {item.description}
                    </Text>
                    <Text style={[styles.activityTime, { color: colors.mutedForeground }]}>
                      {formatRelativeTime(item.timestamp)}
                    </Text>
                  </View>
                </View>
                {idx < (activity.slice(0, 6).length - 1) && (
                  <View style={[styles.activityLine, { backgroundColor: colors.border }]} />
                )}
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function formatRelativeTime(timestamp: string): string {
  const now = Date.now();
  const then = new Date(timestamp).getTime();
  const diffMs = now - then;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 100 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  greeting: { fontSize: 13, fontFamily: "Inter_400Regular" },
  shopName: { fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  roleTag: { fontSize: 12, fontFamily: "Inter_500Medium", textTransform: "capitalize", marginTop: 2 },
  stagePill: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
  },
  stageDot: { width: 6, height: 6, borderRadius: 3 },
  stageText: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "capitalize" },
  avatarBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  statsGrid: { flexDirection: "row", gap: 10 },
  overdueBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    marginTop: 14,
  },
  overdueText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: "#B91C1C" },
  section: { marginTop: 28 },
  seeAll: { fontSize: 13, fontFamily: "Inter_500Medium" },
  riskCard: {
    padding: 14,
    borderWidth: 1,
    marginBottom: 8,
    gap: 4,
  },
  riskTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  riskOrder: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  riskCustomer: { fontSize: 13, fontFamily: "Inter_400Regular" },
  riskDate: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 2 },
  activityList: { borderWidth: 1, padding: 14 },
  activityItem: { flexDirection: "row", gap: 12, paddingVertical: 10 },
  activityDot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  activityBody: { flex: 1, gap: 2 },
  activityDesc: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  activityTime: { fontSize: 11, fontFamily: "Inter_400Regular" },
  activityLine: { height: 1, marginLeft: 20 },
});
