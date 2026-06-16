import { Feather } from "@expo/vector-icons";
import { useListOrders } from "@workspace/api-client-react";
import type { Order } from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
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
const GOLD_MID = "#FDE68A";

const STATUS_PROGRESS: Record<string, number> = {
  intake: 5, cutting: 35, stitching: 60, trial: 75, finishing: 85, ready: 100, cancelled: 0,
};
const STATUS_LABEL: Record<string, string> = {
  intake: "Intake", cutting: "Cutting", stitching: "Stitching",
  trial: "Trial", finishing: "Finishing", ready: "Ready", cancelled: "Cancelled",
};

const EMBROIDERY_TIPS = [
  "Mark your design centre before starting — it keeps everything balanced.",
  "Use a hoop slightly larger than your pattern area for best tension.",
  "Cut thread at 18\" lengths to minimise tangling and fraying.",
  "Work from the centre outward to prevent fabric puckering.",
  "Press gently with a damp cloth — never iron directly on embroidery.",
  "Keep stitch tension consistent; check the back as often as the front.",
  "When changing colours, anchor threads neatly so the back stays clean.",
];

const EMBELLISHMENT_TYPES = ["sequins", "beads", "zari", "mirror", "kundan", "thread", "hand-embroidery", "machine-embroidery"];

function garmentInitials(t: string) {
  return t.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}

function WorkCard({ order }: { order: Order }) {
  const colors = useColors();
  const router = useRouter();
  const progress = STATUS_PROGRESS[order.status] ?? 10;
  const label = STATUS_LABEL[order.status] ?? order.status;

  let dueText = "";
  if (order.promisedDeliveryDate) {
    const d = new Date(order.promisedDeliveryDate);
    dueText = `Due ${d.getDate()} ${d.toLocaleString("en-IN", { month: "short" })}`;
  }

  const isUrgent = order.promisedDeliveryDate
    ? (new Date(order.promisedDeliveryDate).getTime() - Date.now()) < 2 * 24 * 60 * 60 * 1000
    : false;

  return (
    <Pressable
      onPress={() => router.push(`/track/${order.orderNumber}`)}
      style={({ pressed }) => [
        styles.workCard,
        { backgroundColor: colors.card, borderColor: isUrgent ? GOLD : colors.border, opacity: pressed ? 0.88 : 1 },
      ]}
    >
      {isUrgent && (
        <View style={styles.urgentBanner}>
          <Feather name="alert-circle" size={11} color={GOLD} />
          <Text style={styles.urgentText}>Due soon</Text>
        </View>
      )}
      <View style={styles.workCardTop}>
        <View style={[styles.garmentDot, { backgroundColor: GOLD_LIGHT }]}>
          <Text style={[styles.garmentDotText, { color: GOLD }]}>{garmentInitials(order.garmentType)}</Text>
        </View>
        <View style={styles.workInfo}>
          <Text style={[styles.workOrderNum, { color: colors.mutedForeground }]}>{order.orderNumber}</Text>
          <Text style={[styles.workCustomer, { color: colors.foreground }]} numberOfLines={1}>{order.customerName}</Text>
          <Text style={[styles.workGarment, { color: colors.mutedForeground }]} numberOfLines={1}>{order.garmentType}</Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: GOLD + "20" }]}>
          <Text style={[styles.statusPillText, { color: GOLD }]}>{label}</Text>
        </View>
      </View>
      <View style={styles.workProgressRow}>
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View style={[styles.progressFill, { width: `${progress}%` as `${number}%`, backgroundColor: GOLD }]} />
        </View>
        <Text style={[styles.progressPct, { color: colors.mutedForeground }]}>{progress}%</Text>
      </View>
      {dueText ? (
        <Text style={[styles.dueText, { color: isUrgent ? GOLD : colors.mutedForeground }]}>{dueText}</Text>
      ) : null}
    </Pressable>
  );
}

function StatCard({ icon, value, label, color }: { icon: React.ComponentProps<typeof Feather>["name"]; value: string | number; label: string; color: string }) {
  const colors = useColors();
  return (
    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.statIcon, { backgroundColor: color + "20" }]}>
        <Feather name={icon} size={18} color={color} />
      </View>
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

export default function EmbroideryHomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const router = useRouter();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 24 : insets.bottom + 80;

  const { data, isLoading, refetch, isRefetching } = useListOrders({
    ...(user?.id ? { assignedStaffId: user.id } : {}),
    limit: 50,
  });

  const allOrders = data?.data ?? [];
  const activeOrders = useMemo(
    () => allOrders.filter(o => o.status !== "cancelled" && o.status !== "ready"),
    [allOrders]
  );
  const completedOrders = useMemo(
    () => allOrders.filter(o => o.status === "ready"),
    [allOrders]
  );
  const urgentOrders = useMemo(
    () => activeOrders.filter(o =>
      o.promisedDeliveryDate &&
      (new Date(o.promisedDeliveryDate).getTime() - Date.now()) < 2 * 24 * 60 * 60 * 1000
    ),
    [activeOrders]
  );

  const todayTip = EMBROIDERY_TIPS[new Date().getDay() % EMBROIDERY_TIPS.length] ?? EMBROIDERY_TIPS[0];
  const firstName = (user?.name ?? "there").split(" ")[0];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={GOLD} />
        }
        contentContainerStyle={{ paddingTop: topPad + 4, paddingBottom: bottomPad }}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={[styles.avatar, { backgroundColor: GOLD }]}>
            <Text style={styles.avatarText}>
              {(user?.name ?? "E").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
            </Text>
          </View>
          <View style={styles.headerMid}>
            <Text style={[styles.greetName, { color: colors.foreground }]}>
              {greeting()}, {firstName} ✨
            </Text>
            <Text style={[styles.greetSub, { color: colors.mutedForeground }]}>Embroidery Artisan</Text>
          </View>
          <Pressable
            onPress={() => router.push(`/track/` as never)}
            style={[styles.searchBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="search" size={18} color={colors.foreground} />
          </Pressable>
        </View>

        {/* ── Gold banner ── */}
        <View style={[styles.banner, { backgroundColor: GOLD }]}>
          <View style={styles.bannerLeft}>
            <Text style={styles.bannerTitle}>Your embroidery queue</Text>
            <Text style={styles.bannerSub}>
              {activeOrders.length} active · {urgentOrders.length} urgent
            </Text>
          </View>
          <View style={styles.needleIcon}>
            <Feather name="scissors" size={36} color="rgba(255,255,255,0.35)" />
          </View>
        </View>

        {/* ── Stats row ── */}
        <View style={styles.statsRow}>
          <StatCard icon="layers" value={activeOrders.length} label="In Progress" color={GOLD} />
          <StatCard icon="check-circle" value={completedOrders.length} label="Completed" color="#16A34A" />
          <StatCard icon="alert-circle" value={urgentOrders.length} label="Urgent" color="#DC2626" />
        </View>

        {/* ── Active Jobs ── */}
        <View style={styles.sectionRow}>
          <View style={styles.sectionLeft}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>My Embroidery Jobs</Text>
            {activeOrders.length > 0 && (
              <View style={[styles.countBadge, { backgroundColor: GOLD }]}>
                <Text style={styles.countBadgeText}>{activeOrders.length}</Text>
              </View>
            )}
          </View>
          <Pressable onPress={() => router.push("/(tabs)/embroidery-work")} style={styles.viewAllBtn}>
            <Text style={[styles.viewAllText, { color: GOLD }]}>View all</Text>
            <Feather name="chevron-right" size={14} color={GOLD} />
          </Pressable>
        </View>

        {isLoading ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Loading…</Text>
          </View>
        ) : activeOrders.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="check-circle" size={28} color={colors.mutedForeground} style={{ opacity: 0.4 }} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No active jobs — all clear! ✨</Text>
          </View>
        ) : (
          <View style={styles.jobList}>
            {activeOrders.slice(0, 5).map(order => (
              <WorkCard key={order.id} order={order} />
            ))}
            {activeOrders.length > 5 && (
              <Pressable
                onPress={() => router.push("/(tabs)/embroidery-work")}
                style={[styles.moreBtn, { borderColor: GOLD }]}
              >
                <Text style={[styles.moreBtnText, { color: GOLD }]}>
                  +{activeOrders.length - 5} more jobs
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* ── Embellishment Quick Ref ── */}
        <Text style={[styles.sectionTitle, { color: colors.foreground, paddingHorizontal: 18, marginBottom: 10 }]}>
          Work Types
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {EMBELLISHMENT_TYPES.map(type => (
            <View key={type} style={[styles.chip, { backgroundColor: GOLD_LIGHT, borderColor: GOLD_MID }]}>
              <Text style={[styles.chipText, { color: GOLD }]}>
                {type.charAt(0).toUpperCase() + type.slice(1).replace("-", " ")}
              </Text>
            </View>
          ))}
        </ScrollView>

        {/* ── Tip of the Day ── */}
        <View style={[styles.tipCard, { backgroundColor: GOLD_LIGHT }]}>
          <View style={[styles.tipIcon, { backgroundColor: GOLD_MID }]}>
            <Feather name="zap" size={18} color={GOLD} />
          </View>
          <View style={styles.tipBody}>
            <Text style={[styles.tipTitle, { color: "#92400E" }]}>Embroidery Tip</Text>
            <Text style={[styles.tipText, { color: "#78350F" }]}>{todayTip}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingBottom: 16, gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },
  headerMid: { flex: 1 },
  greetName: { fontSize: 16, fontFamily: "Inter_700Bold", letterSpacing: -0.3 },
  greetSub: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 1 },
  searchBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: "center", justifyContent: "center" },

  banner: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 18,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  bannerLeft: { flex: 1 },
  bannerTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: "#fff", letterSpacing: -0.3 },
  bannerSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.8)", marginTop: 3 },
  needleIcon: { marginLeft: 8 },

  statsRow: { flexDirection: "row", paddingHorizontal: 16, gap: 10, marginBottom: 22 },
  statCard: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 12, alignItems: "center", gap: 6 },
  statIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  statValue: { fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center" },

  sectionRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 18, marginBottom: 12,
  },
  sectionLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontSize: 17, fontFamily: "Inter_700Bold", letterSpacing: -0.3 },
  countBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, minWidth: 22, alignItems: "center" },
  countBadgeText: { fontSize: 12, fontFamily: "Inter_700Bold", color: "#fff" },
  viewAllBtn: { flexDirection: "row", alignItems: "center", gap: 2 },
  viewAllText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },

  jobList: { paddingHorizontal: 16, gap: 10, marginBottom: 8 },
  workCard: { borderRadius: 16, borderWidth: 1.5, padding: 14, gap: 10 },
  urgentBanner: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: -2 },
  urgentText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: GOLD },
  workCardTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  garmentDot: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  garmentDotText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  workInfo: { flex: 1 },
  workOrderNum: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  workCustomer: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  workGarment: { fontSize: 12, fontFamily: "Inter_400Regular" },
  statusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusPillText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  workProgressRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  progressTrack: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  progressPct: { fontSize: 11, fontFamily: "Inter_500Medium", width: 32, textAlign: "right" },
  dueText: { fontSize: 11, fontFamily: "Inter_500Medium" },

  emptyCard: { marginHorizontal: 16, borderRadius: 16, borderWidth: 1, paddingVertical: 28, alignItems: "center", gap: 8, marginBottom: 8 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  moreBtn: { borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed", paddingVertical: 12, alignItems: "center" },
  moreBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },

  chipsScroll: { paddingHorizontal: 16, gap: 8, paddingBottom: 4, marginBottom: 18 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 12, fontFamily: "Inter_500Medium" },

  tipCard: { marginHorizontal: 16, borderRadius: 16, flexDirection: "row", alignItems: "flex-start", padding: 16, gap: 12 },
  tipIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  tipBody: { flex: 1 },
  tipTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 3 },
  tipText: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },
});
