import { useListInvoices } from "@workspace/api-client-react";
import type { Invoice } from "@workspace/api-client-react";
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

import { EmptyState, FilterChip, LoadingState, StatusBadge } from "@/components/UI";
import { useColors } from "@/hooks/useColors";

const INVOICE_FILTERS = [
  { label: "All", value: "" },
  { label: "Pending", value: "pending" },
  { label: "Paid", value: "paid" },
  { label: "Overdue", value: "overdue" },
  { label: "Draft", value: "draft" },
];

export default function InvoicesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState("");

  const { data, isLoading, refetch, isRefetching } = useListInvoices(
    statusFilter ? { status: statusFilter, limit: 50 } : { limit: 50 },
  );

  const invoices = data?.data ?? [];
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const totalDue = invoices.reduce((sum, inv) => sum + inv.dueAmount, 0);

  const renderInvoice = ({ item }: { item: Invoice }) => (
    <Pressable
      onPress={() => router.push(`/invoices/${item.id}`)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radius,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      testID={`invoice-card-${item.id}`}
    >
      <View style={styles.cardTop}>
        <Text style={[styles.invoiceNum, { color: colors.foreground }]}>
          {item.invoiceNumber}
        </Text>
        <StatusBadge status={item.status} />
      </View>

      <Text style={[styles.customerName, { color: colors.foreground }]}>{item.customerName}</Text>

      <View style={styles.amountRow}>
        <View>
          <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>Total</Text>
          <Text style={[styles.amountValue, { color: colors.foreground }]}>
            ₹{item.total.toLocaleString("en-IN")}
          </Text>
        </View>
        {item.dueAmount > 0 && (
          <View style={{ alignItems: "flex-end" }}>
            <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>Due</Text>
            <Text style={[styles.amountValue, { color: "#DC2626" }]}>
              ₹{item.dueAmount.toLocaleString("en-IN")}
            </Text>
          </View>
        )}
      </View>

      {item.dueDate && (
        <Text style={[styles.dueDate, { color: colors.mutedForeground }]}>
          Due {new Date(item.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
        </Text>
      )}
    </Pressable>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Invoices</Text>
        {totalDue > 0 && (
          <Text style={[styles.dueTotal, { color: "#DC2626" }]}>
            ₹{totalDue.toLocaleString("en-IN")} due
          </Text>
        )}
      </View>

      {/* Filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        {INVOICE_FILTERS.map((f) => (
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
          data={invoices}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderInvoice}
          contentContainerStyle={[styles.list, invoices.length === 0 && styles.listEmpty]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="file-text"
              title="No invoices"
              message={statusFilter ? `No ${statusFilter} invoices` : "Invoices will appear here"}
            />
          }
          scrollEnabled={!!invoices.length}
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
  dueTotal: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  filters: { paddingHorizontal: 16, gap: 8, paddingBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 120, gap: 10 },
  listEmpty: { flex: 1 },
  card: { padding: 16, borderWidth: 1, gap: 6 },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  invoiceNum: { fontSize: 14, fontFamily: "Inter_700Bold" },
  customerName: { fontSize: 15, fontFamily: "Inter_500Medium" },
  amountRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  amountLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  amountValue: { fontSize: 17, fontFamily: "Inter_700Bold" },
  dueDate: { fontSize: 12, fontFamily: "Inter_400Regular" },
});
