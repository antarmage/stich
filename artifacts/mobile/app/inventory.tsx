import { Feather } from "@expo/vector-icons";
import { useListInventory } from "@workspace/api-client-react";
import type { InventoryItem } from "@workspace/api-client-react";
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
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, FilterChip, LoadingState } from "@/components/UI";
import { useColors } from "@/hooks/useColors";

const TYPE_FILTERS = [
  { label: "All", value: "" },
  { label: "Fabric", value: "fabric" },
  { label: "Thread", value: "thread" },
  { label: "Button", value: "button" },
  { label: "Zipper", value: "zipper" },
  { label: "Other", value: "other" },
];

export default function InventoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [typeFilter, setTypeFilter] = useState("");
  const [search, setSearch] = useState("");

  const { data: allItems, isLoading, refetch, isRefetching } = useListInventory(
    typeFilter ? { type: typeFilter } : undefined,
  );

  const items: InventoryItem[] = Array.isArray(allItems) ? allItems : [];
  const filteredItems = search
    ? items.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()))
    : items;

  const lowStockItems = items.filter((i) => i.quantity <= (i.reorderLevel ?? 5));
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const renderItem = ({ item }: { item: InventoryItem }) => {
    const isLow = item.quantity <= (item.reorderLevel ?? 5);
    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.card,
            borderColor: isLow ? "#FCA5A5" : colors.border,
            borderRadius: colors.radius,
          },
        ]}
      >
        <View style={styles.cardLeft}>
          <View style={[styles.itemIcon, { backgroundColor: isLow ? "#FEE2E2" : colors.secondary }]}>
            <Feather
              name={isLow ? "alert-triangle" : "package"}
              size={18}
              color={isLow ? "#DC2626" : colors.mutedForeground}
            />
          </View>
          <View style={styles.itemInfo}>
            <Text style={[styles.itemName, { color: colors.foreground }]}>{item.name}</Text>
            {item.type && (
              <Text style={[styles.itemType, { color: colors.mutedForeground }]}>{item.type}</Text>
            )}
            {item.supplier && (
              <Text style={[styles.itemSupplier, { color: colors.mutedForeground }]}>
                {item.supplier}
              </Text>
            )}
          </View>
        </View>
        <View style={styles.cardRight}>
          <Text style={[styles.quantity, { color: isLow ? "#DC2626" : colors.foreground }]}>
            {item.quantity}
          </Text>
          <Text style={[styles.unit, { color: colors.mutedForeground }]}>{item.unit}</Text>
          {item.reorderLevel != null && (
            <Text style={[styles.reorder, { color: colors.mutedForeground }]}>
              Min: {item.reorderLevel}
            </Text>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>Inventory</Text>
        {lowStockItems.length > 0 && (
          <View style={[styles.alertPill, { backgroundColor: "#FEE2E2" }]}>
            <Text style={styles.alertText}>{lowStockItems.length} low stock</Text>
          </View>
        )}
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search items…"
            placeholderTextColor={colors.mutedForeground}
            style={[styles.searchInput, { color: colors.foreground }]}
          />
        </View>
      </View>

      {/* Type filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        {TYPE_FILTERS.map((f) => (
          <FilterChip
            key={f.value}
            label={f.label}
            active={typeFilter === f.value}
            onPress={() => setTypeFilter(f.value)}
          />
        ))}
      </ScrollView>

      {isLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={[styles.list, filteredItems.length === 0 && styles.listEmpty]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="package"
              title="No inventory items"
              message={
                search
                  ? `No items matching "${search}"`
                  : "Add fabrics, threads, and materials to track stock"
              }
            />
          }
          scrollEnabled={!!filteredItems.length}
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
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: { padding: 4 },
  title: { flex: 1, fontSize: 24, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  alertPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  alertText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#B91C1C" },
  searchWrap: { paddingHorizontal: 16, marginBottom: 10 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  filters: { paddingHorizontal: 16, gap: 8, paddingBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 120, gap: 8 },
  listEmpty: { flex: 1 },
  card: {
    padding: 14,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  itemIcon: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  itemType: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
  itemSupplier: { fontSize: 11, fontFamily: "Inter_400Regular" },
  cardRight: { alignItems: "flex-end" },
  quantity: { fontSize: 22, fontFamily: "Inter_700Bold" },
  unit: { fontSize: 11, fontFamily: "Inter_400Regular" },
  reorder: { fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 2 },
});
