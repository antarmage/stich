import { Feather } from "@expo/vector-icons";
import {
  useCreateMeasurement,
  useGetCustomer,
  useGetCustomerStats,
  useListMeasurements,
  useListOrders,
} from "@workspace/api-client-react";
import type { Order } from "@workspace/api-client-react";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { LoadingState, StatusBadge } from "@/components/UI";
import { useColors } from "@/hooks/useColors";

type FeatherName = React.ComponentProps<typeof Feather>["name"];

const MEASUREMENT_FIELDS: { key: string; label: string }[] = [
  { key: "chest", label: "Chest" },
  { key: "waist", label: "Waist" },
  { key: "hip", label: "Hip" },
  { key: "shoulder", label: "Shoulder" },
  { key: "armLength", label: "Arm Length" },
  { key: "inseam", label: "Inseam" },
  { key: "outerseam", label: "Outerseam" },
  { key: "height", label: "Height" },
];

const GARMENT_TYPES = ["Salwar Kameez", "Saree Blouse", "Lehenga", "Kurti", "Shirt", "Trousers", "Suit", "Other"];

export default function CustomerDetailScreen() {
  const { id, openMeasurement, garmentType: garmentTypeParam } = useLocalSearchParams<{
    id: string;
    openMeasurement?: string;
    garmentType?: string;
  }>();
  const colors = useColors();
  const navigation = useNavigation();
  const router = useRouter();

  const customerId = Number(id);

  const { data: customer, isLoading, refetch } = useGetCustomer(customerId);
  const { data: stats } = useGetCustomerStats(customerId);
  const { data: measurements, refetch: refetchMeasurements } = useListMeasurements(customerId);
  const { data: ordersData } = useListOrders({ limit: 20 });
  const createMeasurement = useCreateMeasurement();

  const customerOrders = ordersData?.data?.filter((o) => o.customerId === customerId) ?? [];
  const latestMeasurement = measurements?.[0] ?? null;

  const getMeasForGarment = (gt: string) =>
    measurements?.find((m) => m.garmentType === gt) ?? null;

  const [measModal, setMeasModal] = useState(false);
  const [garmentType, setGarmentType] = useState("Salwar Kameez");
  const [measValues, setMeasValues] = useState<Record<string, string>>({});
  const [measNotes, setMeasNotes] = useState("");
  const [prefillDate, setPrefillDate] = useState<string | null>(null);
  const [pendingPrefillGarment, setPendingPrefillGarment] = useState<string | null>(null);

  const autoOpenHandled = useRef(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: customer?.name ?? "Customer",
      headerStyle: { backgroundColor: colors.card },
      headerTintColor: colors.foreground,
      headerTitleStyle: { fontFamily: "Inter_700Bold" },
    });
  }, [navigation, customer, colors]);

  const prefillFromMeasurement = (gt: string) => {
    const match = getMeasForGarment(gt);
    if (match) {
      const prefilled: Record<string, string> = {};
      MEASUREMENT_FIELDS.forEach(({ key }) => {
        const val = match.values[key];
        if (val != null) prefilled[key] = String(val);
      });
      setMeasValues(prefilled);
      setPrefillDate(match.createdAt);
    } else {
      setMeasValues({});
      setPrefillDate(null);
    }
  };

  useEffect(() => {
    if (openMeasurement === "true" && !autoOpenHandled.current) {
      autoOpenHandled.current = true;
      const preselected = garmentTypeParam ?? "Salwar Kameez";
      setGarmentType(preselected);
      setMeasModal(true);
      setPendingPrefillGarment(preselected);
    }
  }, [openMeasurement, garmentTypeParam]);

  useEffect(() => {
    if (pendingPrefillGarment !== null && measurements !== undefined) {
      prefillFromMeasurement(pendingPrefillGarment);
      setPendingPrefillGarment(null);
    }
  }, [pendingPrefillGarment, measurements]);

  const openMeasModal = () => {
    const defaultGarment = latestMeasurement?.garmentType ?? "Salwar Kameez";
    setGarmentType(defaultGarment);
    prefillFromMeasurement(defaultGarment);
    setMeasModal(true);
  };

  const handleSaveMeasurements = async () => {
    const values: Record<string, number> = {};
    MEASUREMENT_FIELDS.forEach(({ key }) => {
      const v = measValues[key];
      if (v && !isNaN(Number(v))) values[key] = Number(v);
    });
    try {
      await createMeasurement.mutateAsync({
        customerId,
        data: {
          garmentType,
          values,
          notes: measNotes || undefined,
        },
      });
      void refetchMeasurements();
      setMeasModal(false);
      setMeasValues({});
      setMeasNotes("");
      setPrefillDate(null);
    } catch {
      Alert.alert("Error", "Could not save measurements. Please try again.");
    }
  };

  if (isLoading) return <LoadingState />;
  if (!customer) {
    return (
      <View
        style={[
          styles.root,
          { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
        ]}
      >
        <Text style={{ color: colors.mutedForeground }}>Customer not found.</Text>
      </View>
    );
  }

  const handleCall = () => {
    if (customer.phone) void Linking.openURL(`tel:${customer.phone}`);
  };
  const handleWhatsApp = () => {
    const num = customer.whatsapp ?? customer.phone;
    if (num) void Linking.openURL(`https://wa.me/${num.replace(/\D/g, "")}`);
  };

  return (
    <>
      <ScrollView
        style={[styles.root, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => void refetch()}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: colors.primary }]}>
          <View style={[styles.profileAvatar, { backgroundColor: colors.primaryForeground + "20" }]}>
            <Text style={[styles.profileAvatarText, { color: colors.primaryForeground }]}>
              {customer.name.charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={[styles.profileName, { color: colors.primaryForeground }]}>{customer.name}</Text>
          <Text style={[styles.profilePhone, { color: colors.primaryForeground, opacity: 0.8 }]}>
            {customer.phone}
          </Text>
          <View style={styles.quickActions}>
            <QAB icon="phone" label="Call" onPress={handleCall} color={colors.primaryForeground} />
            <QAB
              icon="message-circle"
              label="WhatsApp"
              onPress={handleWhatsApp}
              color={colors.primaryForeground}
            />
            <QAB
              icon="plus"
              label="New Order"
              onPress={() => router.push(`/orders/new?customerId=${customerId}`)}
              color={colors.primaryForeground}
            />
          </View>
        </View>

        {/* Stats */}
        {stats && (
          <View style={styles.statsRow}>
            <StatBox label="Orders" value={String(stats.totalOrders)} />
            <StatBox label="Total Spent" value={`₹${stats.totalSpent.toLocaleString("en-IN")}`} />
            {stats.avgOrderValue != null && (
              <StatBox
                label="Avg. Order"
                value={`₹${Math.round(stats.avgOrderValue).toLocaleString("en-IN")}`}
              />
            )}
          </View>
        )}

        {/* Contact Info */}
        <Section title="Contact Info">
          {customer.email && <Row label="Email" value={customer.email} />}
          {customer.address && <Row label="Address" value={customer.address} />}
          {customer.dob && (
            <Row
              label="Birthday"
              value={new Date(customer.dob).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
              })}
            />
          )}
          {customer.notes && <Row label="Notes" value={customer.notes} />}
        </Section>

        {/* Measurements */}
        <Section
          title="Measurements"
          action={
            <Pressable
              onPress={openMeasModal}
              style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.actionLink, { color: colors.accent }]}>
                {latestMeasurement ? "Edit" : "Add"}
              </Text>
            </Pressable>
          }
        >
          {latestMeasurement ? (
            <>
              <View style={[styles.garmentBadge, { backgroundColor: colors.secondary, borderRadius: 8 }]}>
                <Text style={[styles.garmentText, { color: colors.foreground }]}>
                  {latestMeasurement.garmentType}
                </Text>
              </View>
              <View style={styles.measGrid}>
                {MEASUREMENT_FIELDS.map(({ key, label }) => {
                  const val = latestMeasurement.values[key];
                  if (val == null) return null;
                  return (
                    <View
                      key={key}
                      style={[styles.measItem, { backgroundColor: colors.secondary, borderRadius: 8 }]}
                    >
                      <Text style={[styles.measValue, { color: colors.foreground }]}>{val}</Text>
                      <Text style={[styles.measLabel, { color: colors.mutedForeground }]}>
                        {label}
                      </Text>
                    </View>
                  );
                })}
              </View>
              {latestMeasurement.notes && (
                <Text style={[styles.measNotes, { color: colors.mutedForeground }]}>
                  {latestMeasurement.notes}
                </Text>
              )}
            </>
          ) : (
            <Text style={[styles.noMeasText, { color: colors.mutedForeground }]}>
              No measurements recorded yet. Tap Add to capture.
            </Text>
          )}
        </Section>

        {/* Recent Orders */}
        {customerOrders.length > 0 && (
          <Section title="Recent Orders">
            {customerOrders.slice(0, 5).map((order: Order) => (
              <Pressable
                key={order.id}
                onPress={() => router.push(`/orders/${order.id}`)}
                style={({ pressed }) => [
                  styles.orderRow,
                  { borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <View style={styles.orderRowLeft}>
                  <Text style={[styles.orderNum, { color: colors.foreground }]}>{order.orderNumber}</Text>
                  <Text style={[styles.orderType, { color: colors.mutedForeground }]}>
                    {order.garmentType}
                  </Text>
                </View>
                <View style={styles.orderRowRight}>
                  <StatusBadge status={order.status} size="sm" />
                  {order.totalAmount != null && (
                    <Text style={[styles.orderAmount, { color: colors.accent }]}>
                      ₹{order.totalAmount.toLocaleString("en-IN")}
                    </Text>
                  )}
                </View>
              </Pressable>
            ))}
          </Section>
        )}
      </ScrollView>

      {/* Measurements Modal */}
      <Modal visible={measModal} animationType="slide" presentationStyle="formSheet">
        <View style={[styles.modalRoot, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Pressable onPress={() => { setMeasModal(false); setPrefillDate(null); }}>
              <Text style={[styles.modalCancel, { color: colors.mutedForeground }]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Measurements</Text>
            <Pressable onPress={handleSaveMeasurements} disabled={createMeasurement.isPending}>
              <Text style={[styles.modalSave, { color: colors.accent }]}>
                {createMeasurement.isPending ? "Saving…" : "Save"}
              </Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.modalContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Garment Type */}
            <View>
              <Text style={[styles.measFormLabel, { color: colors.mutedForeground, marginBottom: 8 }]}>
                Garment Type *
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
                {GARMENT_TYPES.map((gt) => (
                  <Pressable
                    key={gt}
                    onPress={() => { setGarmentType(gt); prefillFromMeasurement(gt); }}
                    style={[
                      styles.garmentChip,
                      {
                        backgroundColor: garmentType === gt ? colors.primary : colors.secondary,
                        borderColor: garmentType === gt ? colors.primary : colors.border,
                        borderRadius: 99,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.garmentChipText,
                        { color: garmentType === gt ? colors.primaryForeground : colors.foreground },
                      ]}
                    >
                      {gt}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Prefill date hint */}
            {prefillDate != null && (
              <View style={[styles.prefillBanner, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                <Feather name={"clock" as FeatherName} size={12} color={colors.mutedForeground} />
                <Text style={[styles.prefillBannerText, { color: colors.mutedForeground }]}>
                  {"Based on measurements from "}
                  {new Date(prefillDate).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </Text>
              </View>
            )}

            {/* Measurement Values */}
            <View style={styles.measFormGrid}>
              {MEASUREMENT_FIELDS.map(({ key, label }) => (
                <View key={key} style={styles.measFormItem}>
                  <Text style={[styles.measFormLabel, { color: colors.mutedForeground }]}>
                    {label} (cm)
                  </Text>
                  <TextInput
                    value={measValues[key] ?? ""}
                    onChangeText={(v) => setMeasValues((prev) => ({ ...prev, [key]: v }))}
                    placeholder="—"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="numeric"
                    style={[
                      styles.measFormInput,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        color: colors.foreground,
                        borderRadius: 8,
                      },
                    ]}
                  />
                </View>
              ))}
            </View>

            {/* Notes */}
            <View>
              <Text style={[styles.measFormLabel, { color: colors.mutedForeground, marginBottom: 4 }]}>
                Notes
              </Text>
              <TextInput
                value={measNotes}
                onChangeText={setMeasNotes}
                placeholder="Any special fitting notes…"
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={3}
                style={[
                  styles.measFormInput,
                  styles.measNotesInput,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    color: colors.foreground,
                    borderRadius: 8,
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

function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.section,
        { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
      ]}
    >
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
          {title.toUpperCase()}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

function QAB({
  icon,
  label,
  onPress,
  color,
}: {
  icon: FeatherName;
  label: string;
  onPress: () => void;
  color: string;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.qab, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.qabIcon, { backgroundColor: color + "20" }]}>
        <Feather name={icon} size={18} color={color} />
      </View>
      <Text style={[styles.qabLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.statBox,
        { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
      ]}
    >
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: 12, paddingBottom: 40 },
  profileCard: { padding: 24, alignItems: "center", gap: 6 },
  profileAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  profileAvatarText: { fontSize: 28, fontFamily: "Inter_700Bold" },
  profileName: { fontSize: 22, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  profilePhone: { fontSize: 14, fontFamily: "Inter_400Regular" },
  quickActions: { flexDirection: "row", gap: 24, marginTop: 16 },
  qab: { alignItems: "center", gap: 6 },
  qabIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  qabLabel: { fontSize: 11, fontFamily: "Inter_500Medium" },
  statsRow: { flexDirection: "row", gap: 10, paddingHorizontal: 16 },
  statBox: { flex: 1, padding: 14, borderWidth: 1, alignItems: "center", gap: 2 },
  statValue: { fontSize: 18, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  section: { marginHorizontal: 16, padding: 16, borderWidth: 1, gap: 10 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5 },
  actionLink: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
  rowLabel: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  rowValue: { fontSize: 13, fontFamily: "Inter_500Medium", flex: 2, textAlign: "right" },
  garmentBadge: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5 },
  garmentText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  measGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  measItem: { paddingHorizontal: 12, paddingVertical: 8, alignItems: "center", minWidth: 70 },
  measValue: { fontSize: 16, fontFamily: "Inter_700Bold" },
  measLabel: { fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 2 },
  measNotes: { fontSize: 12, fontFamily: "Inter_400Regular", fontStyle: "italic" },
  noMeasText: { fontSize: 13, fontFamily: "Inter_400Regular", fontStyle: "italic" },
  orderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: 10,
  },
  orderRowLeft: { gap: 2 },
  orderRowRight: { alignItems: "flex-end", gap: 4 },
  orderNum: { fontSize: 13, fontFamily: "Inter_700Bold" },
  orderType: { fontSize: 12, fontFamily: "Inter_400Regular" },
  orderAmount: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  // Modal
  modalRoot: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 17, fontFamily: "Inter_700Bold" },
  modalCancel: { fontSize: 15, fontFamily: "Inter_400Regular" },
  modalSave: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  modalContent: { padding: 16, paddingBottom: 48, gap: 20 },
  garmentChip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  garmentChipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  measFormGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  measFormItem: { width: "47%" },
  measFormLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  measFormInput: {
    borderWidth: 1,
    padding: 10,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    marginTop: 4,
  },
  measNotesInput: { height: 80, textAlignVertical: "top" },
  prefillBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 8,
  },
  prefillBannerText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1 },
});
