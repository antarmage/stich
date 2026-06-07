import { Feather } from "@expo/vector-icons";
import { useGetInvoice, useRecordPayment } from "@workspace/api-client-react";
import { useLocalSearchParams, useNavigation } from "expo-router";
import React, { useLayoutEffect, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";

import { LoadingState, StatusBadge } from "@/components/UI";
import { useColors } from "@/hooks/useColors";

const PAYMENT_MODES = ["cash", "upi", "card", "bank_transfer", "cheque"];

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const navigation = useNavigation();
  const queryClient = useQueryClient();

  const invoiceId = Number(id);

  const { data: invoice, isLoading, refetch } = useGetInvoice(invoiceId);
  const recordPayment = useRecordPayment();

  const [payModal, setPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState("cash");
  const [payReference, setPayReference] = useState("");
  const [payNotes, setPayNotes] = useState("");

  useLayoutEffect(() => {
    navigation.setOptions({
      title: invoice?.invoiceNumber ?? "Invoice",
      headerStyle: { backgroundColor: colors.card },
      headerTintColor: colors.foreground,
      headerTitleStyle: { fontFamily: "Inter_700Bold" },
    });
  }, [navigation, invoice, colors]);

  const handleRecordPayment = async () => {
    const amount = Number(payAmount);
    if (!payAmount || isNaN(amount) || amount <= 0) {
      Alert.alert("Invalid", "Please enter a valid payment amount.");
      return;
    }
    try {
      await recordPayment.mutateAsync({
        id: invoiceId,
        data: {
          amount,
          paymentMode: payMode,
          reference: payReference || undefined,
          notes: payNotes || undefined,
        },
      });
      void refetch();
      void queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setPayModal(false);
      setPayAmount("");
      setPayReference("");
      setPayNotes("");
    } catch {
      Alert.alert("Error", "Could not record payment. Please try again.");
    }
  };

  if (isLoading) return <LoadingState />;
  if (!invoice) {
    return (
      <View
        style={[
          styles.root,
          { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
        ]}
      >
        <Text style={{ color: colors.mutedForeground }}>Invoice not found.</Text>
      </View>
    );
  }

  const paidPct = invoice.total > 0 ? Math.min((invoice.paidAmount / invoice.total) * 100, 100) : 0;

  return (
    <>
      <ScrollView
        style={[styles.root, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={() => void refetch()} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Invoice Header Card */}
        <View
          style={[
            styles.section,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <View style={styles.invoiceHeader}>
            <View>
              <Text style={[styles.invoiceNum, { color: colors.foreground }]}>
                {invoice.invoiceNumber}
              </Text>
              <Text style={[styles.customerName, { color: colors.mutedForeground }]}>
                {invoice.customerName}
              </Text>
            </View>
            <StatusBadge status={invoice.status} />
          </View>

          {/* Payment Progress */}
          <View style={styles.progressSection}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
              <Text style={[styles.progressLabel, { color: colors.mutedForeground }]}>
                Paid ₹{invoice.paidAmount.toLocaleString("en-IN")} of ₹
                {invoice.total.toLocaleString("en-IN")}
              </Text>
              <Text style={[styles.progressPct, { color: colors.accent }]}>
                {Math.round(paidPct)}%
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: colors.accent, width: `${paidPct}%` },
                ]}
              />
            </View>
          </View>

          {/* Amounts */}
          <View style={styles.amountRow}>
            <AmountBox label="Total" value={`₹${invoice.total.toLocaleString("en-IN")}`} />
            <AmountBox
              label="Paid"
              value={`₹${invoice.paidAmount.toLocaleString("en-IN")}`}
              color="#16A34A"
            />
            <AmountBox
              label="Due"
              value={`₹${invoice.dueAmount.toLocaleString("en-IN")}`}
              color={invoice.dueAmount > 0 ? "#DC2626" : "#16A34A"}
            />
          </View>
        </View>

        {/* Invoice Details */}
        <View
          style={[
            styles.section,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <SectionTitle title="Invoice Details" />
          {invoice.orderId && <Row label="Order ID" value={String(invoice.orderId)} />}
          <Row
            label="Created"
            value={new Date(invoice.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          />
          {invoice.dueDate && (
            <Row
              label="Due Date"
              value={new Date(invoice.dueDate).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
              valueColor={
                invoice.dueAmount > 0 && new Date(invoice.dueDate) < new Date()
                  ? "#DC2626"
                  : undefined
              }
            />
          )}
          {invoice.notes && <Row label="Notes" value={invoice.notes} />}
        </View>

        {/* Line Items */}
        {invoice.items && invoice.items.length > 0 && (
          <View
            style={[
              styles.section,
              { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
            ]}
          >
            <SectionTitle title="Line Items" />
            {invoice.items.map((item, idx) => (
              <View
                key={idx}
                style={[
                  styles.lineItemRow,
                  { borderTopColor: colors.border, borderTopWidth: idx > 0 ? 1 : 0 },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.lineItemDesc, { color: colors.foreground }]}>
                    {item.description}
                  </Text>
                  <Text style={[styles.lineItemQty, { color: colors.mutedForeground }]}>
                    {item.quantity} × ₹{item.unitPrice.toLocaleString("en-IN")}
                  </Text>
                </View>
                <Text style={[styles.lineItemTotal, { color: colors.foreground }]}>
                  ₹{item.total.toLocaleString("en-IN")}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Payment History */}
        {invoice.payments && invoice.payments.length > 0 && (
          <View
            style={[
              styles.section,
              { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
            ]}
          >
            <SectionTitle title="Payment History" />
            {invoice.payments.map((payment, idx) => (
              <View
                key={idx}
                style={[
                  styles.paymentRow,
                  { borderTopColor: colors.border, borderTopWidth: idx > 0 ? 1 : 0 },
                ]}
              >
                <View>
                  <Text style={[styles.payAmount, { color: "#16A34A" }]}>
                    ₹{payment.amount.toLocaleString("en-IN")}
                  </Text>
                  <Text style={[styles.payMode, { color: colors.mutedForeground }]}>
                    {payment.paymentMode}
                    {payment.reference ? ` · Ref: ${payment.reference}` : ""} ·{" "}
                    {new Date(payment.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </Text>
                </View>
                <Feather name="check-circle" size={16} color="#16A34A" />
              </View>
            ))}
          </View>
        )}

        {/* Record Payment Button */}
        {invoice.dueAmount > 0 && (
          <Pressable
            onPress={() => {
              setPayAmount(String(invoice.dueAmount));
              setPayModal(true);
            }}
            style={({ pressed }) => [
              styles.recordBtn,
              {
                backgroundColor: colors.primary,
                borderRadius: colors.radius,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Feather name="credit-card" size={18} color={colors.primaryForeground} />
            <Text style={[styles.recordBtnText, { color: colors.primaryForeground }]}>
              Record Payment · ₹{invoice.dueAmount.toLocaleString("en-IN")} due
            </Text>
          </Pressable>
        )}
      </ScrollView>

      {/* Payment Modal */}
      <Modal visible={payModal} animationType="slide" presentationStyle="formSheet">
        <View style={[styles.modalRoot, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Pressable onPress={() => setPayModal(false)}>
              <Text style={{ color: colors.mutedForeground, fontSize: 15 }}>Cancel</Text>
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Record Payment</Text>
            <Pressable onPress={handleRecordPayment} disabled={recordPayment.isPending}>
              <Text style={{ color: colors.accent, fontSize: 15, fontFamily: "Inter_600SemiBold" }}>
                {recordPayment.isPending ? "Saving…" : "Save"}
              </Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.modalContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Amount (₹) *</Text>
              <TextInput
                value={payAmount}
                onChangeText={setPayAmount}
                placeholder="0"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
                style={[
                  styles.fieldInput,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    color: colors.foreground,
                    borderRadius: colors.radius,
                  },
                ]}
              />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Payment Mode</Text>
              <View style={styles.modeRow}>
                {PAYMENT_MODES.map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => setPayMode(m)}
                    style={({ pressed }) => [
                      styles.modeChip,
                      {
                        backgroundColor: payMode === m ? colors.primary : colors.secondary,
                        borderColor: payMode === m ? colors.primary : colors.border,
                        borderRadius: 99,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeText,
                        { color: payMode === m ? colors.primaryForeground : colors.foreground },
                      ]}
                    >
                      {m === "upi" ? "UPI" : m === "bank_transfer" ? "Bank" : m.charAt(0).toUpperCase() + m.slice(1)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Reference (optional)</Text>
              <TextInput
                value={payReference}
                onChangeText={setPayReference}
                placeholder="Cheque no., UPI ref…"
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.fieldInput,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    color: colors.foreground,
                    borderRadius: colors.radius,
                  },
                ]}
              />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Notes (optional)</Text>
              <TextInput
                value={payNotes}
                onChangeText={setPayNotes}
                placeholder="Any additional notes…"
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={2}
                style={[
                  styles.fieldInput,
                  {
                    height: 70,
                    textAlignVertical: "top",
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    color: colors.foreground,
                    borderRadius: colors.radius,
                  },
                ]}
              />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

function SectionTitle({ title }: { title: string }) {
  const colors = useColors();
  return (
    <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
      {title.toUpperCase()}
    </Text>
  );
}

function Row({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: valueColor ?? colors.foreground }]}>{value}</Text>
    </View>
  );
}

function AmountBox({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  const colors = useColors();
  return (
    <View style={[styles.amountBox, { backgroundColor: colors.secondary, borderRadius: 8 }]}>
      <Text style={[styles.amountValue, { color: color ?? colors.foreground }]}>{value}</Text>
      <Text style={[styles.amountLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  section: { padding: 16, borderWidth: 1, gap: 10 },
  invoiceHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  invoiceNum: { fontSize: 18, fontFamily: "Inter_700Bold" },
  customerName: { fontSize: 14, fontFamily: "Inter_400Regular", marginTop: 2 },
  progressSection: { marginTop: 4 },
  progressLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },
  progressPct: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  progressTrack: { height: 6, borderRadius: 3 },
  progressFill: { height: 6, borderRadius: 3 },
  amountRow: { flexDirection: "row", gap: 8 },
  amountBox: { flex: 1, padding: 10, alignItems: "center", gap: 2 },
  amountValue: { fontSize: 15, fontFamily: "Inter_700Bold" },
  amountLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  rowLabel: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  rowValue: { fontSize: 13, fontFamily: "Inter_500Medium", flex: 2, textAlign: "right" },
  lineItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingTop: 10,
    gap: 8,
  },
  lineItemDesc: { fontSize: 13, fontFamily: "Inter_500Medium" },
  lineItemQty: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  lineItemTotal: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  paymentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 10,
  },
  payAmount: { fontSize: 15, fontFamily: "Inter_700Bold" },
  payMode: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  recordBtn: {
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  recordBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  modalRoot: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 17, fontFamily: "Inter_700Bold" },
  modalContent: { padding: 16, paddingBottom: 48, gap: 20 },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  fieldInput: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  modeRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  modeChip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  modeText: { fontSize: 13, fontFamily: "Inter_500Medium" },
});
