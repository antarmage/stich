import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useColors } from "@/hooks/useColors";

// ─── StatCard ────────────────────────────────────────────────────────────────
interface StatCardProps {
  label: string;
  value: string | number;
  icon: string;
  color?: string;
  onPress?: () => void;
}

export function StatCard({ label, value, icon, color, onPress }: StatCardProps) {
  const colors = useColors();
  const accent = color ?? colors.accent;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.statCard,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radius,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={[styles.statIconBox, { backgroundColor: accent + "18" }]}>
        <Feather name={icon as React.ComponentProps<typeof Feather>["name"]} size={18} color={accent} />
      </View>
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </Pressable>
  );
}

// ─── StatusBadge ─────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string }> = {
  received: { label: "Received", bg: "#DBEAFE", text: "#1D4ED8" },
  cutting: { label: "Cutting", bg: "#FEF3C7", text: "#B45309" },
  stitching: { label: "Stitching", bg: "#E8EBF0", text: "#1C2B4A" },
  embroidery: { label: "Embroidery", bg: "#FCE7F3", text: "#BE185D" },
  finishing: { label: "Finishing", bg: "#FFEDD5", text: "#C2410C" },
  ready: { label: "Ready", bg: "#DCFCE7", text: "#16A34A" },
  delivered: { label: "Delivered", bg: "#F0F9FF", text: "#0369A1" },
  cancelled: { label: "Cancelled", bg: "#FEE2E2", text: "#B91C1C" },
  paid: { label: "Paid", bg: "#DCFCE7", text: "#16A34A" },
  pending: { label: "Pending", bg: "#FEF3C7", text: "#B45309" },
  overdue: { label: "Overdue", bg: "#FEE2E2", text: "#B91C1C" },
  partial: { label: "Partial", bg: "#DBEAFE", text: "#1D4ED8" },
  draft: { label: "Draft", bg: "#F3F4F6", text: "#6B7280" },
  high: { label: "High", bg: "#FEE2E2", text: "#B91C1C" },
  normal: { label: "Normal", bg: "#DBEAFE", text: "#1D4ED8" },
  low: { label: "Low", bg: "#F3F4F6", text: "#6B7280" },
};

interface StatusBadgeProps {
  status: string;
  size?: "sm" | "md";
}

export function StatusBadge({ status, size = "md" }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status.toLowerCase()] ?? {
    label: status,
    bg: "#F3F4F6",
    text: "#6B7280",
  };
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: config.bg,
          paddingHorizontal: size === "sm" ? 6 : 9,
          paddingVertical: size === "sm" ? 2 : 4,
        },
      ]}
    >
      <Text
        style={[
          styles.badgeText,
          { color: config.text, fontSize: size === "sm" ? 10 : 11 },
        ]}
      >
        {config.label}
      </Text>
    </View>
  );
}

// ─── EmptyState ───────────────────────────────────────────────────────────────
interface EmptyStateProps {
  icon: string;
  title: string;
  message?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, message, action }: EmptyStateProps) {
  const colors = useColors();
  return (
    <View style={styles.emptyContainer}>
      <View style={[styles.emptyIconBox, { backgroundColor: colors.muted }]}>
        <Feather
          name={icon as React.ComponentProps<typeof Feather>["name"]}
          size={32}
          color={colors.mutedForeground}
        />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{title}</Text>
      {message ? (
        <Text style={[styles.emptyMessage, { color: colors.mutedForeground }]}>{message}</Text>
      ) : null}
      {action}
    </View>
  );
}

// ─── LoadingState ─────────────────────────────────────────────────────────────
export function LoadingState() {
  const colors = useColors();
  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

// ─── SectionHeader ────────────────────────────────────────────────────────────
interface SectionHeaderProps {
  title: string;
  action?: React.ReactNode;
}

export function SectionHeader({ title, action }: SectionHeaderProps) {
  const colors = useColors();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
      {action}
    </View>
  );
}

// ─── HapticPressable ─────────────────────────────────────────────────────────
interface HapticPressableProps {
  onPress: () => void;
  style?: object | object[];
  children: React.ReactNode;
  disabled?: boolean;
}

export function HapticPressable({ onPress, style, children, disabled }: HapticPressableProps) {
  const handlePress = async () => {
    if (Platform.OS !== "web") {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress();
  };
  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
}

// ─── FAB ─────────────────────────────────────────────────────────────────────
interface FABProps {
  onPress: () => void;
  icon?: string;
}

export function FAB({ onPress, icon = "plus" }: FABProps) {
  const colors = useColors();
  return (
    <Pressable
      onPress={async () => {
        if (Platform.OS !== "web") {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
        onPress();
      }}
      style={({ pressed }) => [
        styles.fab,
        {
          backgroundColor: colors.primary,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Feather name={icon as React.ComponentProps<typeof Feather>["name"]} size={24} color={colors.primaryForeground} />
    </Pressable>
  );
}

// ─── FilterChip ───────────────────────────────────────────────────────────────
interface FilterChipProps {
  label: string;
  active: boolean;
  onPress: () => void;
}

export function FilterChip({ label, active, onPress }: FilterChipProps) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? colors.primary : colors.secondary,
          borderColor: active ? colors.primary : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.chipText,
          { color: active ? colors.primaryForeground : colors.foreground },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// ─── Divider ─────────────────────────────────────────────────────────────────
export function Divider() {
  const colors = useColors();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  statCard: {
    flex: 1,
    padding: 14,
    borderWidth: 1,
    gap: 6,
    minWidth: 140,
  },
  statIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  statValue: {
    fontSize: 22,
    fontWeight: "700" as const,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  badge: {
    borderRadius: 99,
    alignSelf: "flex-start",
  },
  badgeText: {
    fontFamily: "Inter_600SemiBold",
    textTransform: "capitalize",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyIconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  emptyMessage: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.2,
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 100,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  divider: {
    height: 1,
    marginVertical: 8,
  },
});
