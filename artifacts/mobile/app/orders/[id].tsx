import { Feather } from "@expo/vector-icons";
import {
  useGetOrder,
  useGetOrderStages,
  useUpdateOrderStatus,
} from "@workspace/api-client-react";
import { useLocalSearchParams, useNavigation } from "expo-router";
import React, { useLayoutEffect, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";

import { LoadingState, StatusBadge } from "@/components/UI";
import { useColors } from "@/hooks/useColors";

const STATUS_FLOW = [
  "received",
  "cutting",
  "stitching",
  "finishing",
  "ready",
  "delivered",
];

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const [updating, setUpdating] = useState(false);

  const orderId = Number(id);

  const { data: order, isLoading, refetch } = useGetOrder(orderId);
  const { data: stages } = useGetOrderStages(orderId);
  const updateStatus = useUpdateOrderStatus();

  useLayoutEffect(() => {
    navigation.setOptions({
      title: order?.orderNumber ?? "Order",
      headerStyle: { backgroundColor: colors.card },
      headerTintColor: colors.foreground,
      headerTitleStyle: { fontFamily: "Inter_700Bold" },
    });
  }, [navigation, order, colors]);

  const handleUpdateStatus = (newStatus: string) => {
    Alert.alert(
      "Update Status",
      `Mark this order as "${newStatus}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            setUpdating(true);
            try {
              await updateStatus.mutateAsync({ id: orderId, data: { status: newStatus } });
              void refetch();
              void queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
            } catch {
              Alert.alert("Error", "Could not update status. Try again.");
            } finally {
              setUpdating(false);
            }
          },
        },
      ],
    );
  };

  if (isLoading) return <LoadingState />;

  if (!order) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}>
        <Text style={{ color: colors.mutedForeground }}>Order not found.</Text>
      </View>
    );
  }

  const currentIdx = STATUS_FLOW.indexOf(order.status);
  const nextStatus = currentIdx < STATUS_FLOW.length - 1 ? STATUS_FLOW[currentIdx + 1] : null;

  const isOverdue =
    order.promisedDeliveryDate &&
    new Date(order.promisedDeliveryDate) < new Date() &&
    order.status !== "delivered" &&
    order.status !== "cancelled";

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={false} onRefresh={() => void refetch()} tintColor={colors.primary} />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Status Section */}
      <View
        style={[
          styles.section,
          { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
        ]}
      >
        <View style={styles.statusRow}>
          <StatusBadge status={order.status} />
          <StatusBadge status={order.priority} />
        </View>

        {/* Progress bar */}
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: colors.accent,
                width: `${((currentIdx + 1) / STATUS_FLOW.length) * 100}%`,
              },
            ]}
          />
        </View>

        <View style={styles.progressLabels}>
          {STATUS_FLOW.map((s, idx) => (
            <Text
              key={s}
              style={[
                styles.progressLabel,
                {
                  color: idx <= currentIdx ? colors.accent : colors.mutedForeground,
                  fontFamily: idx === currentIdx ? "Inter_600SemiBold" : "Inter_400Regular",
                },
              ]}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </Text>
          ))}
        </View>

        {nextStatus && (
          <Pressable
            onPress={() => handleUpdateStatus(nextStatus)}
            disabled={updating}
            style={({ pressed }) => [
              styles.updateBtn,
              {
                backgroundColor: colors.primary,
                borderRadius: colors.radius,
                opacity: pressed || updating ? 0.7 : 1,
              },
            ]}
            testID="update-status-button"
          >
            <Text style={[styles.updateBtnText, { color: colors.primaryForeground }]}>
              Mark as {nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}
            </Text>
          </Pressable>
        )}
      </View>

      {/* Order Info */}
      <View
        style={[
          styles.section,
          { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
        ]}
      >
        <SectionTitle title="Order Details" />
        <Row label="Customer" value={order.customerName} />
        {order.customerPhone && <Row label="Phone" value={order.customerPhone} />}
        <Row label="Garment" value={order.garmentType} />
        {order.description && <Row label="Description" value={order.description} />}
        {order.assignedStaffName && <Row label="Assigned to" value={order.assignedStaffName} />}
        {order.promisedDeliveryDate && (
          <Row
            label="Delivery Date"
            value={new Date(order.promisedDeliveryDate).toLocaleDateString("en-IN", {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
            valueColor={isOverdue ? "#DC2626" : undefined}
          />
        )}
      </View>

      {/* Payment Info */}
      {(order.totalAmount != null || order.advanceAmount != null) && (
        <View
          style={[
            styles.section,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <SectionTitle title="Payment" />
          {order.totalAmount != null && (
            <Row label="Total Amount" value={`₹${order.totalAmount.toLocaleString("en-IN")}`} />
          )}
          {order.advanceAmount != null && (
            <Row label="Advance Paid" value={`₹${order.advanceAmount.toLocaleString("en-IN")}`} valueColor={colors.success} />
          )}
          {order.totalAmount != null && order.paidAmount != null && (
            <Row
              label="Balance Due"
              value={`₹${(order.totalAmount - order.paidAmount).toLocaleString("en-IN")}`}
              valueColor={order.totalAmount > order.paidAmount ? "#DC2626" : colors.success}
            />
          )}
        </View>
      )}

      {/* Production Stages */}
      {stages && stages.length > 0 && (
        <View
          style={[
            styles.section,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <SectionTitle title="Production Stages" />
          {stages.map((stage) => (
            <View key={stage.id} style={styles.stageRow}>
              <View
                style={[
                  styles.stageDot,
                  {
                    backgroundColor:
                      stage.status === "completed"
                        ? colors.success
                        : stage.status === "in_progress"
                        ? colors.accent
                        : colors.border,
                  },
                ]}
              >
                {stage.status === "completed" && (
                  <Feather name="check" size={10} color="#fff" />
                )}
              </View>
              <View style={styles.stageInfo}>
                <Text style={[styles.stageName, { color: colors.foreground }]}>{stage.stageName}</Text>
                <StatusBadge status={stage.status} size="sm" />
              </View>
              {stage.assignedStaffName && (
                <Text style={[styles.stageStaff, { color: colors.mutedForeground }]}>
                  {stage.assignedStaffName}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Notes */}
      {order.notes && (
        <View
          style={[
            styles.section,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <SectionTitle title="Notes" />
          <Text style={[styles.notes, { color: colors.foreground }]}>{order.notes}</Text>
        </View>
      )}
    </ScrollView>
  );
}

function SectionTitle({ title }: { title: string }) {
  const colors = useColors();
  return (
    <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{title.toUpperCase()}</Text>
  );
}

interface RowProps {
  label: string;
  value: string;
  valueColor?: string;
}

function Row({ label, value, valueColor }: RowProps) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: valueColor ?? colors.foreground }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  section: { padding: 16, borderWidth: 1, gap: 10 },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5 },
  statusRow: { flexDirection: "row", gap: 8 },
  progressTrack: { height: 4, borderRadius: 2, marginVertical: 4 },
  progressFill: { height: 4, borderRadius: 2 },
  progressLabels: { flexDirection: "row", justifyContent: "space-between" },
  progressLabel: { fontSize: 9 },
  updateBtn: { padding: 13, alignItems: "center", marginTop: 4 },
  updateBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
  rowLabel: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  rowValue: { fontSize: 13, fontFamily: "Inter_500Medium", flex: 2, textAlign: "right" },
  notes: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  stageRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  stageDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  stageInfo: { flex: 1, gap: 4 },
  stageName: { fontSize: 14, fontFamily: "Inter_500Medium" },
  stageStaff: { fontSize: 12, fontFamily: "Inter_400Regular" },
});
