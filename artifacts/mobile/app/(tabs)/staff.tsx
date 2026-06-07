import { Feather } from "@expo/vector-icons";
import { useListStaff } from "@workspace/api-client-react";
import type { StaffMember } from "@workspace/api-client-react";
import React from "react";
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, LoadingState, StatusBadge } from "@/components/UI";
import { useColors } from "@/hooks/useColors";

const ROLE_ICONS: Record<string, string> = {
  tailor: "scissors",
  cutter: "square",
  embroiderer: "star",
  finisher: "check-circle",
  manager: "briefcase",
  admin: "shield",
};

export default function StaffScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const { data: staffList, isLoading, refetch, isRefetching } = useListStaff();

  const staff = staffList ?? [];
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const renderStaff = ({ item }: { item: StaffMember }) => {
    const iconName = (ROLE_ICONS[item.role?.toLowerCase() ?? ""] ?? "user") as React.ComponentProps<typeof Feather>["name"];
    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
          },
        ]}
      >
        <View style={styles.cardLeft}>
          <View style={[styles.avatar, { backgroundColor: colors.primary + "18" }]}>
            <Feather name={iconName} size={20} color={colors.primary} />
          </View>
          <View style={styles.info}>
            <Text style={[styles.name, { color: colors.foreground }]}>{item.name}</Text>
            <Text style={[styles.role, { color: colors.mutedForeground }]}>
              {item.role ? item.role.charAt(0).toUpperCase() + item.role.slice(1) : "Staff"}
            </Text>
            {item.phone && (
              <Text style={[styles.phone, { color: colors.mutedForeground }]}>{item.phone}</Text>
            )}
          </View>
        </View>
        <View style={styles.cardRight}>
          {item.assignedOrdersCount != null && (
            <View style={styles.orderBadge}>
              <Text style={[styles.orderCount, { color: colors.accent }]}>
                {item.assignedOrdersCount}
              </Text>
              <Text style={[styles.orderLabel, { color: colors.mutedForeground }]}>
                active
              </Text>
            </View>
          )}
          <StatusBadge status={item.isActive ? "ready" : "cancelled"} size="sm" />
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Staff</Text>
        <Text style={[styles.count, { color: colors.mutedForeground }]}>
          {staff.length} members
        </Text>
      </View>

      {/* Capacity Overview */}
      {staff.length > 0 && (
        <View
          style={[
            styles.capacityBar,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
              marginHorizontal: 16,
              marginBottom: 12,
            },
          ]}
        >
          <Text style={[styles.capacityLabel, { color: colors.mutedForeground }]}>
            Team Workload
          </Text>
          <View style={styles.capacityRow}>
            {staff.slice(0, 6).map((s) => (
              <View key={s.id} style={styles.capacityItem}>
                <View style={[styles.capacityAvatar, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.capacityInitial, { color: colors.primaryForeground }]}>
                    {s.name.charAt(0)}
                  </Text>
                </View>
                <Text style={[styles.capacityCount, { color: colors.foreground }]}>
                  {s.assignedOrdersCount ?? 0}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {isLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={staff}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderStaff}
          contentContainerStyle={[styles.list, staff.length === 0 && styles.listEmpty]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="users"
              title="No staff members"
              message="Add staff members to assign orders and track workload"
            />
          }
          scrollEnabled={!!staff.length}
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
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  title: { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: -0.8 },
  count: { fontSize: 14, fontFamily: "Inter_400Regular" },
  capacityBar: { padding: 14, borderWidth: 1 },
  capacityLabel: { fontSize: 12, fontFamily: "Inter_500Medium", marginBottom: 10 },
  capacityRow: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
  capacityItem: { alignItems: "center", gap: 4 },
  capacityAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  capacityInitial: { fontSize: 14, fontFamily: "Inter_700Bold" },
  capacityCount: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  list: { paddingHorizontal: 16, paddingBottom: 120, gap: 8 },
  listEmpty: { flex: 1 },
  card: { padding: 14, borderWidth: 1, flexDirection: "row", alignItems: "center" },
  cardLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  info: { flex: 1 },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  role: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 1 },
  phone: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  cardRight: { alignItems: "flex-end", gap: 6 },
  orderBadge: { alignItems: "center" },
  orderCount: { fontSize: 20, fontFamily: "Inter_700Bold" },
  orderLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },
});
