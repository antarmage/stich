import { useListCustomers } from "@workspace/api-client-react";
import type { Customer } from "@workspace/api-client-react";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, FAB, LoadingState } from "@/components/UI";
import { useColors } from "@/hooks/useColors";

export default function CustomersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [search, setSearch] = useState("");

  const { data, isLoading, refetch, isRefetching } = useListCustomers(
    search ? { search, limit: 50 } : { limit: 50 },
  );

  const customers = data?.data ?? [];
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const renderCustomer = ({ item }: { item: Customer }) => (
    <Pressable
      onPress={() => router.push(`/customers/${item.id}`)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radius,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      testID={`customer-card-${item.id}`}
    >
      <View style={styles.cardRow}>
        <View style={[styles.avatar, { backgroundColor: colors.primary + "18" }]}>
          <Text style={[styles.avatarText, { color: colors.primary }]}>
            {item.name.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.cardInfo}>
          <Text style={[styles.name, { color: colors.foreground }]}>{item.name}</Text>
          <Text style={[styles.phone, { color: colors.mutedForeground }]}>{item.phone}</Text>
        </View>
        <View style={styles.cardStats}>
          {item.totalOrders != null && (
            <Text style={[styles.ordersCount, { color: colors.accent }]}>
              {item.totalOrders} orders
            </Text>
          )}
          {item.totalSpent != null && item.totalSpent > 0 && (
            <Text style={[styles.spent, { color: colors.mutedForeground }]}>
              ₹{item.totalSpent.toLocaleString("en-IN")}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Customers</Text>
        <Text style={[styles.count, { color: colors.mutedForeground }]}>
          {data?.total ?? 0} total
        </Text>
      </View>

      {/* Search */}
      <View style={[styles.searchWrap, { paddingHorizontal: 16, marginBottom: 12 }]}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
            },
          ]}
        >
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name or phone…"
            placeholderTextColor={colors.mutedForeground}
            style={[styles.searchInput, { color: colors.foreground }]}
            autoCapitalize="none"
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Feather name="x" size={15} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
      </View>

      {/* List */}
      {isLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderCustomer}
          contentContainerStyle={[styles.list, customers.length === 0 && styles.listEmpty]}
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
              title={search ? "No customers found" : "No customers yet"}
              message={search ? `No matches for "${search}"` : "Add your first customer to get started"}
            />
          }
          scrollEnabled={!!customers.length}
          showsVerticalScrollIndicator={false}
        />
      )}

      <FAB onPress={() => router.push("/customers/new")} />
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
  searchWrap: {},
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  list: { paddingHorizontal: 16, paddingBottom: 120, gap: 8 },
  listEmpty: { flex: 1 },
  card: { padding: 14, borderWidth: 1 },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontFamily: "Inter_700Bold" },
  cardInfo: { flex: 1 },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  phone: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 1 },
  cardStats: { alignItems: "flex-end" },
  ordersCount: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  spent: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
});
