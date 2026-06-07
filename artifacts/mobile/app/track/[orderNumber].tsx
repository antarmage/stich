import { Feather } from "@expo/vector-icons";
import { useTrackOrder } from "@workspace/api-client-react";
import { useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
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

import { LoadingState, StatusBadge } from "@/components/UI";
import { useColors } from "@/hooks/useColors";

const STAGE_FLOW = [
  "received",
  "cutting",
  "stitching",
  "embroidery",
  "finishing",
  "ready",
  "delivered",
];

export default function TrackOrderScreen() {
  const { orderNumber: routeOrderNumber } = useLocalSearchParams<{ orderNumber?: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [inputNum, setInputNum] = useState<string>(routeOrderNumber ?? "");
  const [searchNum, setSearchNum] = useState<string>(routeOrderNumber ?? "");

  // useTrackOrder has enabled: !!(orderNumber) built-in — empty string disables the query
  const {
    data: tracking,
    isLoading,
    isError,
  } = useTrackOrder(searchNum);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const currentIdx = tracking ? STAGE_FLOW.indexOf(tracking.status) : -1;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topPad + 24, paddingBottom: bottomPad + 40 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Brand Header */}
      <View style={styles.brand}>
        <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
          <Text style={[styles.logoText, { color: colors.primaryForeground }]}>SF</Text>
        </View>
        <Text style={[styles.appName, { color: colors.foreground }]}>StitchFlow</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Track your order status
        </Text>
      </View>

      {/* Search */}
      <View
        style={[
          styles.searchCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius,
          },
        ]}
      >
        <Text style={[styles.searchLabel, { color: colors.foreground }]}>Order Number</Text>
        <View style={styles.searchRow}>
          <TextInput
            value={inputNum}
            onChangeText={setInputNum}
            placeholder="e.g. SF-001"
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="characters"
            style={[
              styles.searchInput,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.foreground,
                borderRadius: 8,
              },
            ]}
          />
          <Pressable
            onPress={() => setSearchNum(inputNum.trim())}
            disabled={!inputNum.trim()}
            style={({ pressed }) => [
              styles.searchBtn,
              {
                backgroundColor: colors.primary,
                borderRadius: 8,
                opacity: pressed || !inputNum.trim() ? 0.7 : 1,
              },
            ]}
          >
            <Feather name="search" size={18} color={colors.primaryForeground} />
          </Pressable>
        </View>
      </View>

      {isLoading && <LoadingState />}

      {isError && !isLoading && searchNum !== "" && (
        <View style={[styles.errorCard, { backgroundColor: "#FEE2E2", borderRadius: colors.radius }]}>
          <Feather name="alert-circle" size={20} color="#B91C1C" />
          <Text style={styles.errorText}>
            Order not found. Please check the order number and try again.
          </Text>
        </View>
      )}

      {tracking && !isLoading && (
        <>
          {/* Order Info */}
          <View
            style={[
              styles.orderCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <View style={styles.orderCardTop}>
              <View>
                <Text style={[styles.orderNum, { color: colors.foreground }]}>
                  {tracking.orderNumber}
                </Text>
                <Text style={[styles.garmentType, { color: colors.mutedForeground }]}>
                  {tracking.garmentType} for {tracking.customerName}
                </Text>
              </View>
              <StatusBadge status={tracking.status} />
            </View>

            {tracking.progressPercent != null && (
              <View style={styles.progressSection}>
                <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                  <View
                    style={[
                      styles.progressFill,
                      { backgroundColor: colors.accent, width: `${tracking.progressPercent}%` },
                    ]}
                  />
                </View>
                <Text style={[styles.progressText, { color: colors.mutedForeground }]}>
                  {Math.round(tracking.progressPercent)}% complete
                </Text>
              </View>
            )}

            {tracking.promisedDeliveryDate && (
              <View
                style={[styles.deliveryBox, { backgroundColor: colors.secondary, borderRadius: 8 }]}
              >
                <Feather name="calendar" size={14} color={colors.accent} />
                <Text style={[styles.deliveryText, { color: colors.foreground }]}>
                  Expected delivery:{" "}
                  {new Date(tracking.promisedDeliveryDate).toLocaleDateString("en-IN", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </Text>
              </View>
            )}
          </View>

          {/* Production Stage Timeline from stages array */}
          <View
            style={[
              styles.timelineCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
              },
            ]}
          >
            <Text style={[styles.timelineTitle, { color: colors.mutedForeground }]}>
              PRODUCTION STAGES
            </Text>
            {STAGE_FLOW.map((stage, idx) => {
              const isCompleted = idx < currentIdx;
              const isCurrent = idx === currentIdx;
              return (
                <View key={stage} style={styles.timelineRow}>
                  <View style={styles.timelineLeft}>
                    <View
                      style={[
                        styles.timelineDot,
                        {
                          backgroundColor: isCompleted
                            ? "#16A34A"
                            : isCurrent
                              ? colors.accent
                              : colors.border,
                          borderColor: isCurrent ? colors.accent : "transparent",
                          borderWidth: isCurrent ? 2 : 0,
                        },
                      ]}
                    >
                      {isCompleted && <Feather name="check" size={10} color="#fff" />}
                    </View>
                    {idx < STAGE_FLOW.length - 1 && (
                      <View
                        style={[
                          styles.timelineLine,
                          { backgroundColor: isCompleted ? "#16A34A" : colors.border },
                        ]}
                      />
                    )}
                  </View>
                  <View style={styles.timelineContent}>
                    <Text
                      style={[
                        styles.timelineStage,
                        {
                          color: isCompleted
                            ? "#16A34A"
                            : isCurrent
                              ? colors.foreground
                              : colors.mutedForeground,
                          fontFamily: isCurrent ? "Inter_700Bold" : "Inter_400Regular",
                        },
                      ]}
                    >
                      {stage.charAt(0).toUpperCase() + stage.slice(1)}
                    </Text>
                    {isCurrent && (
                      <Text style={[styles.timelineCurrent, { color: colors.accent }]}>
                        In progress
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>

          {/* Risk / ETA note */}
          {tracking.estimatedCompletionDate && (
            <View
              style={[
                styles.etaCard,
                { backgroundColor: colors.accent + "18", borderRadius: colors.radius },
              ]}
            >
              <Feather name="clock" size={16} color={colors.accent} />
              <Text style={[styles.etaText, { color: colors.foreground }]}>
                Estimated completion:{" "}
                {new Date(tracking.estimatedCompletionDate).toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </Text>
            </View>
          )}

          {tracking.riskLevel && tracking.riskLevel !== "low" && (
            <View
              style={[styles.etaCard, { backgroundColor: "#FEF3C7", borderRadius: colors.radius }]}
            >
              <Feather name="alert-triangle" size={16} color="#B45309" />
              <Text style={[styles.etaText, { color: "#92400E" }]}>
                {tracking.riskLevel === "high"
                  ? "This order is at risk of delay. We're working to ensure timely delivery."
                  : "This order may experience a slight delay. We're monitoring it closely."}
              </Text>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 16 },
  brand: { alignItems: "center", gap: 6, marginBottom: 8 },
  logoBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { fontSize: 20, fontFamily: "Inter_700Bold" },
  appName: { fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  subtitle: { fontSize: 13, fontFamily: "Inter_400Regular" },
  searchCard: { padding: 16, borderWidth: 1, gap: 10 },
  searchLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  searchRow: { flexDirection: "row", gap: 8 },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    fontFamily: "Inter_500Medium",
  },
  searchBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  errorCard: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 14 },
  errorText: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", color: "#B91C1C" },
  orderCard: { padding: 16, borderWidth: 1, gap: 12 },
  orderCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  orderNum: { fontSize: 18, fontFamily: "Inter_700Bold" },
  garmentType: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  progressSection: { gap: 6 },
  progressTrack: { height: 6, borderRadius: 3 },
  progressFill: { height: 6, borderRadius: 3 },
  progressText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  deliveryBox: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10 },
  deliveryText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  timelineCard: { padding: 16, borderWidth: 1 },
  timelineTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5, marginBottom: 16 },
  timelineRow: { flexDirection: "row", gap: 12 },
  timelineLeft: { alignItems: "center", width: 24 },
  timelineDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineLine: { width: 2, flex: 1, minHeight: 16 },
  timelineContent: { flex: 1, paddingBottom: 16, gap: 2 },
  timelineStage: { fontSize: 14 },
  timelineCurrent: { fontSize: 12, fontFamily: "Inter_500Medium" },
  etaCard: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 14 },
  etaText: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
});
