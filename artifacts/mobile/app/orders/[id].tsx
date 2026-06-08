import { Feather } from "@expo/vector-icons";
import {
  useGetOrder,
  useGetOrderStages,
  useUpdateOrderStatus,
} from "@workspace/api-client-react";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useLayoutEffect, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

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

interface DesignAgreement {
  id: number;
  orderId: number;
  fabricType: string | null;
  fabricColor: string | null;
  styleNotes: string | null;
  embellishments: string | null;
  liningDetails: string | null;
  colorPalette: string | null;
  designNotes: string | null;
  status: "draft" | "boutique_approved" | "agreed" | "revision_requested";
  boutiqueSignedAt: string | null;
  boutiqueSignedBy: string | null;
  customerSignedAt: string | null;
  customerSignedByName: string | null;
  revisionNotes: string | null;
}

async function designFetch(path: string, options?: RequestInit) {
  const token = await SecureStore.getItemAsync("sf_auth_token");
  const r = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers as Record<string, string> ?? {}),
    },
  });
  return r;
}

const DESIGN_STATUS_COLOR: Record<string, string> = {
  draft: "#6B7280",
  boutique_approved: "#1D4ED8",
  agreed: "#16A34A",
  revision_requested: "#D97706",
};
const DESIGN_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  boutique_approved: "Boutique Approved",
  agreed: "✓ Agreed by Both",
  revision_requested: "Revision Requested",
};

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const [updating, setUpdating] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [showCustomerInput, setShowCustomerInput] = useState(false);

  const orderId = Number(id);
  const router = useRouter();

  const { data: order, isLoading, refetch } = useGetOrder(orderId);
  const { data: stages } = useGetOrderStages(orderId);
  const updateStatus = useUpdateOrderStatus();

  const { data: design, refetch: refetchDesign } = useQuery<DesignAgreement | null>({
    queryKey: ["design", orderId],
    queryFn: async () => {
      const r = await designFetch(`/api/orders/${orderId}/design`);
      if (r.status === 404) return null;
      if (!r.ok) return null;
      return r.json() as Promise<DesignAgreement>;
    },
    enabled: !!orderId,
  });

  const boutiqueApprove = useMutation({
    mutationFn: async () => {
      const r = await designFetch(`/api/orders/${orderId}/design/boutique-approve`, { method: "PATCH" });
      if (!r.ok) { const e = await r.json(); throw new Error(e.error ?? "Failed"); }
      return r.json();
    },
    onSuccess: () => void refetchDesign(),
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  const customerApprove = useMutation({
    mutationFn: async (name: string) => {
      const r = await designFetch(`/api/orders/${orderId}/design/customer-approve`, {
        method: "PATCH",
        body: JSON.stringify({ customerName: name }),
      });
      if (!r.ok) { const e = await r.json(); throw new Error(e.error ?? "Failed"); }
      return r.json();
    },
    onSuccess: () => { void refetchDesign(); setCustomerName(""); setShowCustomerInput(false); },
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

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

  const handleBoutiqueApprove = () => {
    Alert.alert("Boutique Approve", "Confirm this design on behalf of the boutique?", [
      { text: "Cancel", style: "cancel" },
      { text: "Approve", onPress: () => boutiqueApprove.mutate() },
    ]);
  };

  const handleCustomerApprove = () => {
    if (!customerName.trim()) {
      Alert.alert("Name Required", "Enter the customer's name to confirm approval.");
      return;
    }
    Alert.alert("Customer Approval", `Lock design as approved by "${customerName}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm & Lock", onPress: () => customerApprove.mutate(customerName.trim()) },
    ]);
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
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
        <View style={styles.statusRow}>
          <StatusBadge status={order.status} />
          <StatusBadge status={order.priority} />
        </View>

        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View
            style={[styles.progressFill, { backgroundColor: colors.accent, width: `${((currentIdx + 1) / STATUS_FLOW.length) * 100}%` }]}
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
              { backgroundColor: colors.primary, borderRadius: colors.radius, opacity: pressed || updating ? 0.7 : 1 },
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
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
        <SectionTitle title="Order Details" />
        <Row label="Customer" value={order.customerName} />
        {order.customerPhone && <Row label="Phone" value={order.customerPhone} />}
        <Row label="Garment" value={order.garmentType} />
        <Pressable
          onPress={() =>
            router.push(
              `/customers/${order.customerId}?openMeasurement=true&garmentType=${encodeURIComponent(order.garmentType)}`
            )
          }
          style={({ pressed }) => [
            styles.measBtn,
            { backgroundColor: colors.secondary, borderColor: colors.border, borderRadius: colors.radius, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Feather name="edit-2" size={14} color={colors.accent} />
          <Text style={[styles.measBtnText, { color: colors.accent }]}>Record Measurement</Text>
        </Pressable>
        {order.description && <Row label="Description" value={order.description} />}
        {order.assignedStaffName && <Row label="Assigned to" value={order.assignedStaffName} />}
        {order.promisedDeliveryDate && (
          <Row
            label="Delivery Date"
            value={new Date(order.promisedDeliveryDate).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
            valueColor={isOverdue ? "#DC2626" : undefined}
          />
        )}
      </View>

      {/* Design Agreement */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
        <View style={styles.sectionHeader}>
          <SectionTitle title="Design Agreement" />
          {design && (
            <View style={[styles.designStatusBadge, { backgroundColor: `${DESIGN_STATUS_COLOR[design.status]}20` }]}>
              <Text style={[styles.designStatusText, { color: DESIGN_STATUS_COLOR[design.status] ?? colors.mutedForeground }]}>
                {DESIGN_STATUS_LABEL[design.status] ?? design.status}
              </Text>
            </View>
          )}
        </View>

        {!design ? (
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            No design specification yet. Create one from the web app to start the approval workflow.
          </Text>
        ) : (
          <>
            {/* Revision banner */}
            {design.status === "revision_requested" && design.revisionNotes && (
              <View style={[styles.revisionBanner, { backgroundColor: "#FFFBEB", borderColor: "#FCD34D" }]}>
                <Text style={styles.revisionText}>
                  <Text style={{ fontFamily: "Inter_600SemiBold" }}>Revision: </Text>
                  {design.revisionNotes}
                </Text>
              </View>
            )}

            {/* Spec fields */}
            <View style={styles.specGrid}>
              {design.fabricType && <SpecRow label="Fabric" value={design.fabricType} />}
              {design.fabricColor && <SpecRow label="Color" value={design.fabricColor} />}
              {design.embellishments && <SpecRow label="Embellishments" value={design.embellishments} />}
              {design.liningDetails && <SpecRow label="Lining" value={design.liningDetails} />}
              {design.colorPalette && <SpecRow label="Palette" value={design.colorPalette} />}
              {design.styleNotes && <SpecRow label="Style" value={design.styleNotes} fullWidth />}
              {design.designNotes && <SpecRow label="Notes" value={design.designNotes} fullWidth />}
            </View>

            {/* Sign-off status */}
            <View style={styles.signoffRow}>
              <SignoffBox
                label="Boutique"
                signed={!!design.boutiqueSignedAt}
                name={design.boutiqueSignedBy}
                date={design.boutiqueSignedAt}
                colors={colors}
              />
              <SignoffBox
                label="Customer"
                signed={!!design.customerSignedAt}
                name={design.customerSignedByName}
                date={design.customerSignedAt}
                colors={colors}
              />
            </View>

            {/* Action buttons */}
            {design.status === "agreed" && (
              <View style={[styles.agreedBanner, { backgroundColor: "#F0FDF4", borderColor: "#86EFAC" }]}>
                <Text style={[styles.agreedText, { color: "#16A34A" }]}>
                  ✓ Design agreed and locked — production can begin
                </Text>
              </View>
            )}

            {(design.status === "draft" || design.status === "revision_requested") && (
              <Pressable
                onPress={handleBoutiqueApprove}
                disabled={boutiqueApprove.isPending}
                style={({ pressed }) => [
                  styles.actionBtn,
                  { backgroundColor: colors.primary, borderRadius: colors.radius, opacity: pressed || boutiqueApprove.isPending ? 0.7 : 1 },
                ]}
              >
                <Text style={[styles.actionBtnText, { color: colors.primaryForeground }]}>
                  {boutiqueApprove.isPending ? "Approving…" : "Boutique Approve Design"}
                </Text>
              </Pressable>
            )}

            {design.status === "boutique_approved" && (
              <View style={styles.customerApproveSection}>
                {!showCustomerInput ? (
                  <Pressable
                    onPress={() => setShowCustomerInput(true)}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      styles.actionBtnOutline,
                      { borderColor: colors.primary, borderRadius: colors.radius, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.actionBtnText, { color: colors.primary }]}>
                      Record Customer Approval
                    </Text>
                  </Pressable>
                ) : (
                  <View style={styles.customerInputGroup}>
                    <TextInput
                      style={[styles.customerInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                      placeholder="Customer's full name"
                      placeholderTextColor={colors.mutedForeground}
                      value={customerName}
                      onChangeText={setCustomerName}
                    />
                    <View style={styles.inputBtnRow}>
                      <Pressable
                        onPress={handleCustomerApprove}
                        disabled={customerApprove.isPending}
                        style={({ pressed }) => [
                          styles.actionBtn,
                          { flex: 1, backgroundColor: colors.primary, borderRadius: colors.radius, opacity: pressed || customerApprove.isPending ? 0.7 : 1 },
                        ]}
                      >
                        <Text style={[styles.actionBtnText, { color: colors.primaryForeground }]}>
                          {customerApprove.isPending ? "Locking…" : "Lock Design ✓"}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => { setShowCustomerInput(false); setCustomerName(""); }}
                        style={[styles.cancelBtn, { borderColor: colors.border, borderRadius: colors.radius }]}
                      >
                        <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 13 }}>Cancel</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            )}
          </>
        )}
      </View>

      {/* Payment Info */}
      {(order.totalAmount != null || order.advanceAmount != null) && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
          <SectionTitle title="Payment" />
          {order.totalAmount != null && <Row label="Total Amount" value={`₹${order.totalAmount.toLocaleString("en-IN")}`} />}
          {order.advanceAmount != null && <Row label="Advance Paid" value={`₹${order.advanceAmount.toLocaleString("en-IN")}`} valueColor={colors.success} />}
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
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
          <SectionTitle title="Production Stages" />
          {stages.map((stage) => (
            <View key={stage.id} style={styles.stageRow}>
              <View
                style={[
                  styles.stageDot,
                  {
                    backgroundColor:
                      stage.status === "completed" ? colors.success
                        : stage.status === "in_progress" ? colors.accent
                        : colors.border,
                  },
                ]}
              >
                {stage.status === "completed" && <Feather name="check" size={10} color="#fff" />}
              </View>
              <View style={styles.stageInfo}>
                <Text style={[styles.stageName, { color: colors.foreground }]}>{stage.stageName}</Text>
                <StatusBadge status={stage.status} size="sm" />
              </View>
              {stage.assignedStaffName && (
                <Text style={[styles.stageStaff, { color: colors.mutedForeground }]}>{stage.assignedStaffName}</Text>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Notes */}
      {order.notes && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
          <SectionTitle title="Notes" />
          <Text style={[styles.notes, { color: colors.foreground }]}>{order.notes}</Text>
        </View>
      )}
    </ScrollView>
  );
}

function SectionTitle({ title }: { title: string }) {
  const colors = useColors();
  return <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{title.toUpperCase()}</Text>;
}

interface RowProps { label: string; value: string; valueColor?: string; }
function Row({ label, value, valueColor }: RowProps) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: valueColor ?? colors.foreground }]}>{value}</Text>
    </View>
  );
}

interface SpecRowProps { label: string; value: string; fullWidth?: boolean; }
function SpecRow({ label, value, fullWidth }: SpecRowProps) {
  const colors = useColors();
  return (
    <View style={[styles.specRow, fullWidth && styles.specRowFull]}>
      <Text style={[styles.specLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.specValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

interface SignoffBoxProps {
  label: string;
  signed: boolean;
  name: string | null;
  date: string | null;
  colors: ReturnType<typeof useColors>;
}
function SignoffBox({ label, signed, name, date, colors }: SignoffBoxProps) {
  return (
    <View style={[styles.signoffBox, { borderColor: signed ? "#86EFAC" : colors.border, backgroundColor: signed ? "#F0FDF4" : colors.background }]}>
      <View style={styles.signoffHeader}>
        <View style={[styles.signoffDot, { backgroundColor: signed ? "#16A34A" : colors.border }]}>
          {signed && <Feather name="check" size={9} color="#fff" />}
        </View>
        <Text style={[styles.signoffLabel, { color: signed ? "#16A34A" : colors.mutedForeground }]}>{label}</Text>
      </View>
      {signed && name ? (
        <Text style={[styles.signoffMeta, { color: colors.mutedForeground }]}>
          {name}
          {date ? `\n${new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
        </Text>
      ) : (
        <Text style={[styles.signoffMeta, { color: colors.mutedForeground }]}>Pending</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  section: { padding: 16, borderWidth: 1, gap: 10 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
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
  stageDot: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  stageInfo: { flex: 1, gap: 4 },
  stageName: { fontSize: 14, fontFamily: "Inter_500Medium" },
  stageStaff: { fontSize: 12, fontFamily: "Inter_400Regular" },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  designStatusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  designStatusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  specGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  specRow: { width: "47%", gap: 2 },
  specRowFull: { width: "100%" },
  specLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  specValue: { fontSize: 13, fontFamily: "Inter_500Medium" },
  signoffRow: { flexDirection: "row", gap: 8 },
  signoffBox: { flex: 1, padding: 10, borderWidth: 1, borderRadius: 8, gap: 4 },
  signoffHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  signoffDot: { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  signoffLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  signoffMeta: { fontSize: 11, fontFamily: "Inter_400Regular", lineHeight: 16 },
  revisionBanner: { padding: 10, borderRadius: 8, borderWidth: 1 },
  revisionText: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#92400E", lineHeight: 18 },
  agreedBanner: { padding: 12, borderRadius: 8, borderWidth: 1, alignItems: "center" },
  agreedText: { fontSize: 13, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  actionBtn: { padding: 13, alignItems: "center" },
  actionBtnOutline: { borderWidth: 1.5, backgroundColor: "transparent" },
  actionBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  customerApproveSection: { gap: 8 },
  customerInputGroup: { gap: 8 },
  customerInput: { borderWidth: 1, borderRadius: 8, padding: 11, fontSize: 14, fontFamily: "Inter_400Regular" },
  inputBtnRow: { flexDirection: "row", gap: 8 },
  cancelBtn: { borderWidth: 1, padding: 13, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  measBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: 11, borderWidth: 1, marginTop: 2 },
  measBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
