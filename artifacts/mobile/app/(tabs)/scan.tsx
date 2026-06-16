import { CameraView, useCameraPermissions } from "expo-camera";
import { Feather } from "@expo/vector-icons";
import { useListOrders } from "@workspace/api-client-react";
import type { Order } from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React, { useRef, useCallback, useState, useMemo } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

const INDIGO = "#6C63FF";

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

function garmentPalette(t: string) {
  const key = t.toLowerCase().split(/\s+/)[0] ?? "";
  return GARMENT_PALETTES[key] ?? { bg: "#F3F4F6", fg: "#374151" };
}

const STATUS_PROGRESS: Record<string, number> = {
  intake: 5, cutting: 35, stitching: 60, trial: 75, finishing: 85, ready: 100, cancelled: 0,
};

const STATUS_LABEL: Record<string, string> = {
  intake: "Intake", cutting: "Cutting", stitching: "Stitching",
  trial: "Trial", finishing: "Finishing", ready: "Ready", cancelled: "Cancelled",
};

const TIPS = [
  "Check measurements and notes before you start for best results.",
  "Double-stitch seams on heavy fabrics for extra durability.",
  "Press each seam as you go — it makes final pressing much easier.",
  "Always read the full order notes before cutting any fabric.",
  "Mark the right side of fabric clearly before cutting.",
  "Confirm fit at the trial stage before finishing the garment.",
  "Keep your workspace clean — it reduces costly mistakes.",
];

function extractOrderNumber(raw: string): string {
  const urlMatch = raw.match(/\/track\/([A-Za-z0-9-]+)\/?(\?.*)?$/);
  if (urlMatch) return urlMatch[1].toUpperCase();
  if (/^[A-Za-z0-9-]+$/.test(raw.trim())) return raw.trim().toUpperCase();
  return "";
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}

function JobCard({ order }: { order: Order }) {
  const colors = useColors();
  const router = useRouter();
  const palette = garmentPalette(order.garmentType);
  const progress = STATUS_PROGRESS[order.status] ?? 10;
  const label = STATUS_LABEL[order.status] ?? order.status;
  const initials = order.garmentType.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  let dueText = "";
  if (order.promisedDeliveryDate) {
    const d = new Date(order.promisedDeliveryDate);
    dueText = `Due: ${d.getDate()} ${d.toLocaleString("en-IN", { month: "short" })} ${d.getFullYear()}`;
  }

  return (
    <Pressable
      style={[styles.jobCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => router.push(`/track/${order.orderNumber}`)}
    >
      <View style={styles.jobCardTop}>
        <Text style={[styles.jobNum, { color: colors.mutedForeground }]}>{order.orderNumber}</Text>
        <View style={[styles.statusBadge, { backgroundColor: INDIGO + "18" }]}>
          <Text style={[styles.statusBadgeText, { color: INDIGO }]}>{label}</Text>
        </View>
      </View>

      <View style={styles.jobCardMid}>
        <View style={[styles.garmentThumb, { backgroundColor: palette.bg }]}>
          <Text style={[styles.garmentInitial, { color: palette.fg }]}>{initials}</Text>
        </View>
        <View style={styles.jobInfo}>
          <Text style={[styles.jobCustomer, { color: colors.foreground }]} numberOfLines={1}>
            {order.customerName}
          </Text>
          <Text style={[styles.jobGarment, { color: colors.mutedForeground }]} numberOfLines={1}>
            {order.garmentType}
          </Text>
          {dueText ? (
            <Text style={[styles.jobDue, { color: INDIGO }]}>{dueText}</Text>
          ) : null}
        </View>
      </View>

      <View style={styles.progressRow}>
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${progress}%` as `${number}%`, backgroundColor: INDIGO },
            ]}
          />
        </View>
        <Text style={[styles.progressPct, { color: colors.mutedForeground }]}>{progress}%</Text>
      </View>
    </Pressable>
  );
}

export default function ScanScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState("");
  const [scanning, setScanning] = useState(false);
  const cooldown = useRef(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const isWeb = Platform.OS === "web";

  const { data } = useListOrders({
    ...(user?.id ? { assignedStaffId: user.id } : {}),
    limit: 30,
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
  const overallProgress = useMemo(() => {
    if (!allOrders.length) return 0;
    const sum = allOrders.reduce((s, o) => s + (STATUS_PROGRESS[o.status] ?? 0), 0);
    return Math.round(sum / allOrders.length);
  }, [allOrders]);

  const todayTip = TIPS[new Date().getDay() % TIPS.length] ?? TIPS[0];
  const firstName = (user?.name ?? "there").split(" ")[0];

  const handleBarcode = useCallback(
    ({ data }: { data: string }) => {
      if (cooldown.current) return;
      const num = extractOrderNumber(data);
      if (!num) return;
      cooldown.current = true;
      setScanning(false);
      router.push(`/track/${num}`);
      setTimeout(() => { cooldown.current = false; }, 2500);
    },
    [router]
  );

  const handleManual = () => {
    const num = manual.trim().toUpperCase();
    if (num) { router.push(`/track/${num}`); setManual(""); }
  };

  const needsPermission = !isWeb && permission && !permission.granted;
  const canScan = !isWeb && permission?.granted;

  if (scanning && canScan) {
    return (
      <View style={styles.cameraRoot}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={handleBarcode}
        />
        <View style={[styles.cameraOverlay, { paddingTop: insets.top + 12 }]}>
          <View style={styles.cameraHeader}>
            <Pressable onPress={() => setScanning(false)} style={styles.cameraClose}>
              <Feather name="x" size={22} color="#fff" />
            </Pressable>
            <Text style={styles.cameraTitle}>Scan Job Code</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.cameraFrameArea}>
            <View style={styles.cameraFrame}>
              <View style={[styles.corner, styles.tl]} />
              <View style={[styles.corner, styles.tr]} />
              <View style={[styles.corner, styles.bl]} />
              <View style={[styles.corner, styles.br]} />
            </View>
            <Text style={styles.cameraHint}>Point camera at the QR code on the order tag</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: topPad + 4, paddingBottom: insets.bottom + 96 }}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={[styles.avatar, { backgroundColor: INDIGO }]}>
            <Text style={styles.avatarText}>
              {(user?.name ?? "T").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
            </Text>
          </View>
          <View style={styles.headerMid}>
            <Text style={[styles.greetName, { color: colors.foreground }]}>
              {greeting()}, {firstName} 👋
            </Text>
            <Text style={[styles.greetSub, { color: colors.mutedForeground }]}>
              Ready to get things stitched?
            </Text>
          </View>
          <View style={[styles.bellBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="bell" size={20} color={colors.foreground} />
          </View>
        </View>

        {/* ── Scan Card ── */}
        <View style={[styles.scanCard, { backgroundColor: colors.card, borderColor: INDIGO + "45" }]}>
          <View style={styles.scanCardTop}>
            <View style={[styles.qrIconBox, { backgroundColor: INDIGO + "15" }]}>
              <Feather name="maximize" size={36} color={INDIGO} />
            </View>
            <View style={styles.scanTexts}>
              <Text style={[styles.scanTitle, { color: colors.foreground }]}>Scan Job Code</Text>
              <Text style={[styles.scanSub, { color: colors.mutedForeground }]}>
                Scan the QR code on the job card{"\n"}to start working
              </Text>
            </View>
          </View>

          {isWeb ? null : needsPermission ? (
            <Pressable
              onPress={() => void requestPermission()}
              style={[styles.scanBtn, { backgroundColor: INDIGO }]}
            >
              <Feather name="camera" size={18} color="#fff" />
              <Text style={styles.scanBtnText}>Allow Camera to Scan</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => setScanning(true)}
              style={[styles.scanBtn, { backgroundColor: INDIGO }]}
            >
              <Feather name="camera" size={18} color="#fff" />
              <Text style={styles.scanBtnText}>Scan Code</Text>
            </Pressable>
          )}

          {/* OR divider */}
          <View style={styles.orRow}>
            <View style={[styles.orLine, { backgroundColor: colors.border }]} />
            <Text style={[styles.orText, { color: colors.mutedForeground }]}>OR</Text>
            <View style={[styles.orLine, { backgroundColor: colors.border }]} />
          </View>

          {/* Manual entry row */}
          <View style={styles.manualBlock}>
            <View style={[styles.manualIcon, { backgroundColor: colors.background }]}>
              <Feather name="list" size={18} color={colors.foreground} />
            </View>
            <TextInput
              value={manual}
              onChangeText={setManual}
              placeholder="Enter Job ID manually"
              placeholderTextColor={colors.mutedForeground}
              style={[styles.manualInput, { color: colors.foreground }]}
              onSubmitEditing={handleManual}
              autoCapitalize="characters"
              returnKeyType="search"
            />
            <Pressable onPress={handleManual} style={[styles.manualGo, { backgroundColor: INDIGO + "18" }]}>
              <Feather name="chevron-right" size={18} color={INDIGO} />
            </Pressable>
          </View>
        </View>

        {/* ── Today's Jobs ── */}
        <View style={styles.sectionRow}>
          <View style={styles.sectionLeft}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Today's Jobs</Text>
            <View style={[styles.countBadge, { backgroundColor: INDIGO }]}>
              <Text style={styles.countBadgeText}>{activeOrders.length}</Text>
            </View>
          </View>
          <Pressable onPress={() => router.push("/(tabs)/work")} style={styles.viewAllBtn}>
            <Text style={[styles.viewAllText, { color: INDIGO }]}>View all</Text>
            <Feather name="chevron-right" size={14} color={INDIGO} />
          </Pressable>
        </View>

        {activeOrders.length === 0 ? (
          <View style={[styles.emptyJobs, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="check-circle" size={28} color={colors.mutedForeground} />
            <Text style={[styles.emptyJobsText, { color: colors.mutedForeground }]}>All caught up!</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.jobsScroll}
          >
            {activeOrders.slice(0, 8).map(order => (
              <JobCard key={order.id} order={order} />
            ))}
          </ScrollView>
        )}

        {/* ── My Progress Today ── */}
        <View style={[styles.progressCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.progressCardHdr}>
            <View style={[styles.progressIcon, { backgroundColor: "#DCFCE7" }]}>
              <Feather name="bar-chart-2" size={18} color="#16A34A" />
            </View>
            <Text style={[styles.progressCardTitle, { color: colors.foreground }]}>My Progress Today</Text>
          </View>
          <View style={styles.progressStats}>
            <View style={styles.progressStat}>
              <Text style={[styles.progressNum, { color: colors.foreground }]}>{activeOrders.length}</Text>
              <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>Jobs In Progress</Text>
            </View>
            <View style={[styles.progressDivider, { backgroundColor: colors.border }]} />
            <View style={styles.progressStat}>
              <Text style={[styles.progressNum, { color: colors.foreground }]}>{completedOrders.length}</Text>
              <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>Completed</Text>
            </View>
            <View style={[styles.progressDivider, { backgroundColor: colors.border }]} />
            <View style={styles.progressStat}>
              <Text style={[styles.progressNum, { color: "#16A34A" }]}>{overallProgress}%</Text>
              <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>Overall Progress</Text>
            </View>
          </View>
        </View>

        {/* ── Tip of the Day ── */}
        <View style={styles.tipCard}>
          <View style={styles.tipIconBox}>
            <Feather name="zap" size={18} color="#D97706" />
          </View>
          <View style={styles.tipBody}>
            <Text style={styles.tipTitle}>Tip of the Day</Text>
            <Text style={styles.tipText}>{todayTip}</Text>
          </View>
          <Feather name="chevron-right" size={18} color="#D97706" />
        </View>
      </ScrollView>
    </View>
  );
}

const CORNER_SIZE = 22;
const FRAME_SIZE  = 220;

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingBottom: 16,
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  headerMid: { flex: 1 },
  greetName: { fontSize: 16, fontFamily: "Inter_700Bold", letterSpacing: -0.3 },
  greetSub:  { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 1 },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  scanCard: {
    marginHorizontal: 16,
    marginBottom: 24,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: "dashed",
    padding: 18,
    gap: 14,
  },
  scanCardTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  qrIconBox: {
    width: 72,
    height: 72,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  scanTexts: { flex: 1 },
  scanTitle: { fontSize: 17, fontFamily: "Inter_700Bold", letterSpacing: -0.3, marginBottom: 4 },
  scanSub:   { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },

  scanBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
  },
  scanBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },

  orRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  orLine: { flex: 1, height: 1 },
  orText:  { fontSize: 13, fontFamily: "Inter_400Regular" },

  manualBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  manualIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  manualInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    paddingVertical: 8,
  },
  manualGo: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  sectionLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontSize: 17, fontFamily: "Inter_700Bold", letterSpacing: -0.3 },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    minWidth: 22,
    alignItems: "center",
  },
  countBadgeText: { fontSize: 12, fontFamily: "Inter_700Bold", color: "#fff" },
  viewAllBtn: { flexDirection: "row", alignItems: "center", gap: 2 },
  viewAllText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },

  jobsScroll: { paddingHorizontal: 16, gap: 12, paddingBottom: 4 },
  jobCard: {
    width: 200,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  jobCardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  jobNum:     { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.2 },
  statusBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  statusBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  jobCardMid: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  garmentThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  garmentInitial: { fontSize: 14, fontFamily: "Inter_700Bold" },
  jobInfo: { flex: 1 },
  jobCustomer: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  jobGarment:  { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  jobDue:      { fontSize: 11, fontFamily: "Inter_500Medium", marginTop: 3 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  progressTrack: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill:  { height: 6, borderRadius: 3 },
  progressPct:   { fontSize: 11, fontFamily: "Inter_500Medium", width: 32, textAlign: "right" },

  emptyJobs: {
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 28,
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  emptyJobsText: { fontSize: 14, fontFamily: "Inter_400Regular" },

  progressCard: {
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 14,
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  progressCardHdr: { flexDirection: "row", alignItems: "center", gap: 10 },
  progressIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  progressCardTitle: { fontSize: 16, fontFamily: "Inter_700Bold", letterSpacing: -0.3 },
  progressStats: { flexDirection: "row", alignItems: "center" },
  progressStat:  { flex: 1, alignItems: "center", gap: 3 },
  progressNum:   { fontSize: 24, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  progressLabel: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 15 },
  progressDivider: { width: 1, height: 40 },

  tipCard: {
    marginHorizontal: 16,
    backgroundColor: "#FFF8E7",
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  tipIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
  },
  tipBody: { flex: 1 },
  tipTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#92400E", marginBottom: 3 },
  tipText:  { fontSize: 12, fontFamily: "Inter_400Regular", color: "#78350F", lineHeight: 17 },

  cameraRoot: { flex: 1, backgroundColor: "#000" },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  cameraClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  cameraTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: "#fff" },
  cameraFrameArea: { alignItems: "center", gap: 24 },
  cameraFrame: { width: FRAME_SIZE, height: FRAME_SIZE },
  corner: {
    position: "absolute",
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: "#fff",
    borderWidth: 3,
  },
  tl: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 6 },
  tr: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 6 },
  bl: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 6 },
  br: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 6 },
  cameraHint: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
});
