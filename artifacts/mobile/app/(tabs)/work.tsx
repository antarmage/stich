import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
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
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

const NAVY = "#1C2B4A";

const STAGE_FILTERS = [
  { label: "All", value: "" },
  { label: "Cutting", value: "cutting" },
  { label: "Stitching", value: "stitching" },
  { label: "Trial", value: "trial" },
  { label: "Ready", value: "ready" },
  { label: "Finishing", value: "finishing" },
];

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

function garmentPalette(garmentType: string) {
  const key = garmentType.toLowerCase().split(/\s+/)[0] ?? "";
  return GARMENT_PALETTES[key] ?? { bg: "#F3F4F6", fg: "#374151" };
}

function GarmentThumb({ garmentType }: { garmentType: string }) {
  const p = garmentPalette(garmentType);
  const initials = garmentType
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <View style={[styles.thumb, { backgroundColor: p.bg }]}>
      <Text style={[styles.thumbText, { color: p.fg }]}>{initials}</Text>
    </View>
  );
}

interface StatCardProps {
  label: string;
  value: number;
  sub: string;
  icon: string;
  bg: string;
  accent: string;
}
function StatCard({ label, value, sub, icon, bg, accent }: StatCardProps) {
  return (
    <View style={[styles.statCard, { backgroundColor: bg }]}>
      <View style={styles.statTop}>
        <Text style={styles.statValue}>{value}</Text>
        <View style={[styles.statIcon, { backgroundColor: accent + "22" }]}>
          <Feather name={icon as React.ComponentProps<typeof Feather>["name"]} size={15} color={accent} />
        </View>
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statSub}>{sub}</Text>
    </View>
  );
}

function getDueBadge(order: Order): { label: string; color: string; bg: string } | null {
  if (!order.promisedDeliveryDate) return null;
  const due = new Date(order.promisedDeliveryDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  const diff = Math.floor((due.getTime() - today.getTime()) / 86_400_000);
  if (diff === 0)  return { label: "Due Today",      color: "#92400E", bg: "#FEF3C7" };
  if (diff === -1) return { label: "Due Yesterday",  color: "#991B1B", bg: "#FEE2E2" };
  if (diff < -1)   return { label: `${-diff}d overdue`, color: "#991B1B", bg: "#FEE2E2" };
  if (diff <= 2)   return { label: `Due in ${diff}d`, color: "#1D4ED8", bg: "#DBEAFE" };
  return null;
}

const STAGE_LABEL: Record<string, string> = {
  received:    "Received",
  pending:     "Pending",
  in_progress: "In Progress",
  cutting:     "Cutting",
  stitching:   "Stitching",
  finishing:   "Finishing",
  trial:       "Trial",
  ready:       "Ready",
  delivered:   "Delivered",
};

function OrderCard({ order, onPress }: { order: Order; onPress: () => void }) {
  const due = getDueBadge(order);
  const isAlert = due && (due.label.includes("Yesterday") || due.label.includes("overdue") || due.label === "Due Today");
  const stageLabel = STAGE_LABEL[order.status] ?? order.status.replace(/_/g, " ");

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.87 : 1 }]}
    >
      <GarmentThumb garmentType={order.garmentType ?? "Order"} />

      <View style={styles.cardBody}>
        <Text style={styles.cardOrderNum}>{order.orderNumber}</Text>
        <Text style={styles.cardCustomer} numberOfLines={1}>{order.customerName}</Text>
        <Text style={styles.cardGarment}  numberOfLines={1}>{order.garmentType}</Text>

        {due && (
          <View style={[styles.dueBadge, { backgroundColor: due.bg }]}>
            <Text style={[styles.dueBadgeText, { color: due.color }]}>{due.label}</Text>
            {isAlert && (
              <Feather name="alert-triangle" size={10} color={due.color} style={{ marginLeft: 3 }} />
            )}
          </View>
        )}

        <View style={styles.metaRow}>
          {order.assignedStaffName ? (
            <>
              <Feather name="user" size={11} color="#9CA3AF" />
              <Text style={styles.metaText}>{order.assignedStaffName}</Text>
              <Text style={styles.metaSep}>|</Text>
            </>
          ) : null}
          <MaterialCommunityIcons name="scissors-cutting" size={11} color="#9CA3AF" />
          <Text style={styles.metaText}>{stageLabel}</Text>
        </View>
      </View>

      <View style={styles.cardRight}>
        {order.totalAmount != null && (
          <Text style={styles.cardPrice}>
            ₹{Number(order.totalAmount).toLocaleString("en-IN")}
          </Text>
        )}
        <Feather name="chevron-right" size={18} color="#D1D5DB" style={{ marginTop: 6 }} />
      </View>
    </Pressable>
  );
}

type Section = { title: string; titleColor: string; data: Order[] };

export default function WorkScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const [search, setSearch]       = useState("");
  const [stageFilter, setStage]   = useState("");

  const isOwner        = user?.role === "owner";
  const isReceptionist = user?.role === "receptionist";
  const isTailor       = !isOwner && !isReceptionist;

  const topPad    = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 24 : insets.bottom + 80;

  const { data, isLoading, refetch, isRefetching } = useListOrders({
    limit: 200,
    ...(isTailor && user?.id ? { assignedStaffId: user.id } : {}),
  });

  const all       = data?.data ?? [];
  const active    = all.filter((o) => !["delivered", "cancelled"].includes(o.status));
  const completed = all.filter((o) => o.status === "delivered");
  const overdue   = active.filter(
    (o) => o.promisedDeliveryDate && new Date(o.promisedDeliveryDate) < new Date()
  );
  const inProg    = active.filter((o) =>
    ["cutting", "stitching", "finishing", "in_progress", "trial"].includes(o.status)
  );

  const filtered = useMemo(() => {
    let list = active;
    if (stageFilter) list = list.filter((o) => o.status === stageFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (o) =>
          o.customerName?.toLowerCase().includes(q) ||
          o.orderNumber?.toLowerCase().includes(q) ||
          o.garmentType?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [all, stageFilter, search]);

  const stageCounts = useMemo(() => {
    const m: Record<string, number> = {};
    active.forEach((o) => { m[o.status] = (m[o.status] ?? 0) + 1; });
    return m;
  }, [active]);

  const pills = STAGE_FILTERS.map((f) => ({
    ...f,
    count: f.value === "" ? active.length : (stageCounts[f.value] ?? 0),
  })).filter((f) => f.value === "" || f.count > 0);

  const overdueSection  = filtered.filter(
    (o) => o.promisedDeliveryDate && new Date(o.promisedDeliveryDate) < new Date()
  );
  const inProgSection   = filtered.filter(
    (o) =>
      ["cutting","stitching","finishing","in_progress","trial","received","pending"].includes(o.status) &&
      !(o.promisedDeliveryDate && new Date(o.promisedDeliveryDate) < new Date())
  );

  const sections: Section[] = [
    ...(overdueSection.length  ? [{ title: `OVERDUE (${overdueSection.length})`,    titleColor: "#DC2626", data: overdueSection  }] : []),
    ...(inProgSection.length   ? [{ title: `IN PROGRESS (${inProgSection.length})`, titleColor: "#4F46E5", data: inProgSection   }] : []),
  ];

  const totalPct  = active.length > 0 ? Math.round((completed.length / all.length) * 100) : 0;
  const progPct   = active.length > 0 ? Math.round((inProg.length / active.length) * 100) : 0;
  const compPct   = all.length > 0    ? Math.round((completed.length / all.length) * 100) : 0;
  const overPct   = active.length > 0 ? Math.round((overdue.length / active.length) * 100) : 0;

  return (
    <View style={[styles.root, { backgroundColor: "#F8F6F3" }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: topPad + 10 }]}>
        <Pressable style={styles.headerBtn}>
          <Feather name="menu" size={22} color={NAVY} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Production</Text>
          <Text style={styles.headerSub}>
            {isTailor
              ? `${user?.name ?? "Tailor"}'s queue`
              : "Track & manage all orders"}
          </Text>
        </View>
        <Pressable style={styles.headerBtn}>
          <Feather name="bell" size={22} color={NAVY} />
          {overdue.length > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{overdue.length > 9 ? "9+" : overdue.length}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* ── Search bar ── */}
      <View style={styles.searchRow}>
        <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="search" size={16} color="#9CA3AF" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search orders, customers..."
            placeholderTextColor="#9CA3AF"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Feather name="x" size={15} color="#9CA3AF" />
            </Pressable>
          )}
        </View>
        <Pressable style={[styles.filterBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="sliders" size={18} color={NAVY} />
        </Pressable>
      </View>

      {/* ── Stats 2×2 ── */}
      <View style={styles.statsGrid}>
        <StatCard
          label="Total Orders"  value={active.length}
          sub={`${completed.length} completed`}
          icon="clipboard"   bg="#EEF2FF" accent="#4F46E5"
        />
        <StatCard
          label="In Progress"   value={inProg.length}
          sub={`${progPct}% of total`}
          icon="check-circle" bg="#F0FDF4" accent="#16A34A"
        />
        <StatCard
          label="Completed"     value={completed.length}
          sub={`${compPct}% of total`}
          icon="award"        bg="#F0F9FF" accent="#0284C7"
        />
        <StatCard
          label="Overdue"       value={overdue.length}
          sub={`${overPct}% of total`}
          icon="alert-triangle" bg="#FFF1F2" accent="#E11D48"
        />
      </View>

      {/* ── Stage filter pills ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.pillsScroll}
        contentContainerStyle={styles.pillsRow}
      >
        {pills.map((p) => {
          const active2 = stageFilter === p.value;
          return (
            <Pressable
              key={p.value}
              onPress={() => setStage(p.value)}
              style={[
                styles.pill,
                { borderColor: active2 ? "#4F46E5" : "#E5E7EB", backgroundColor: active2 ? "#4F46E5" : "#fff" },
              ]}
            >
              <Text style={[styles.pillText, { color: active2 ? "#fff" : "#374151" }]}>
                {p.label}{" "}
                <Text style={[styles.pillCount, { color: active2 ? "#C7D2FE" : "#9CA3AF" }]}>
                  {p.count}
                </Text>
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* ── Order list ── */}
      {isLoading ? (
        <View style={styles.centerBox}>
          <Text style={styles.loadingText}>Loading orders…</Text>
        </View>
      ) : (
        <SectionList<Order, Section>
          style={{ flex: 1 }}
          sections={sections}
          keyExtractor={(item) => String(item.id)}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHdr}>
              <Text style={[styles.sectionTitle, { color: section.titleColor }]}>
                {section.title}
              </Text>
              <Pressable>
                <Text style={styles.viewAll}>View all</Text>
              </Pressable>
            </View>
          )}
          renderItem={({ item }) => (
            <OrderCard
              order={item}
              onPress={() => router.push(`/orders/${item.id}`)}
            />
          )}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: bottomPad,
          }}
          stickySectionHeadersEnabled={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={NAVY}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Feather name="check-circle" size={48} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>All done!</Text>
              <Text style={styles.emptyMsg}>
                No active orders{isTailor ? " assigned to you" : ""}
              </Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* ── FAB ── */}
      {(isOwner || isReceptionist) && (
        <Pressable
          onPress={() => router.push("/orders/new")}
          style={({ pressed }) => [styles.fab, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Feather name="plus" size={20} color="#fff" />
          <Text style={styles.fabLabel}>New Order</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  headerBtn: {
    width: 40, height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTitle: {
    fontSize: 19,
    fontFamily: "Inter_700Bold",
    color: NAVY,
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "#6B7280",
    marginTop: 1,
  },
  bellBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#E11D48",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  bellBadgeText: { fontSize: 9, color: "#fff", fontFamily: "Inter_700Bold" },

  searchRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 14,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "web" ? 10 : 11,
    gap: 8,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#111827",
    padding: 0,
  },
  filterBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 14,
  },
  statCard: {
    width: "47%",
    borderRadius: 18,
    padding: 14,
  },
  statTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 4,
  },
  statValue: {
    fontSize: 30,
    fontFamily: "Inter_700Bold",
    color: NAVY,
    letterSpacing: -1,
  },
  statIcon: {
    width: 32, height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#374151",
    marginBottom: 2,
  },
  statSub: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "#9CA3AF",
  },

  pillsScroll: { marginBottom: 8 },
  pillsRow: {
    paddingHorizontal: 16,
    gap: 8,
    flexDirection: "row",
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  pillText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  pillCount: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
  },

  sectionHdr: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.6,
  },
  viewAll: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "#4F46E5",
  },

  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  thumb: {
    width: 76,
    height: 76,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  thumbText: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  cardBody: { flex: 1 },
  cardOrderNum: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "#9CA3AF",
    marginBottom: 2,
  },
  cardCustomer: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: NAVY,
    marginBottom: 1,
  },
  cardGarment: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#6B7280",
    marginBottom: 6,
  },
  dueBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 6,
  },
  dueBadgeText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexWrap: "wrap",
  },
  metaText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "#6B7280",
  },
  metaSep: {
    fontSize: 11,
    color: "#D1D5DB",
    marginHorizontal: 1,
  },
  cardRight: {
    alignItems: "flex-end",
    justifyContent: "flex-start",
    paddingTop: 2,
    flexShrink: 0,
  },
  cardPrice: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: NAVY,
  },

  centerBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#9CA3AF",
  },
  emptyBox: {
    alignItems: "center",
    paddingTop: 60,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: "#374151",
  },
  emptyMsg: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#9CA3AF",
    textAlign: "center",
  },

  fab: {
    position: "absolute",
    bottom: 100,
    right: 20,
    backgroundColor: "#4F46E5",
    borderRadius: 30,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 6,
    shadowColor: "#4F46E5",
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  fabLabel: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
});
