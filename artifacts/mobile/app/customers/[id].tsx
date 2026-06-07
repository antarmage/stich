import { Feather } from "@expo/vector-icons";
import {
  useGetCustomer,
  useGetCustomerStats,
  useListOrders,
} from "@workspace/api-client-react";
import type { Order } from "@workspace/api-client-react";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import React, { useLayoutEffect } from "react";
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { LoadingState, StatusBadge } from "@/components/UI";
import { useColors } from "@/hooks/useColors";

export default function CustomerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const navigation = useNavigation();
  const router = useRouter();

  const customerId = Number(id);

  const { data: customer, isLoading, refetch } = useGetCustomer(customerId);
  const { data: stats } = useGetCustomerStats(customerId);
  const { data: orders } = useListOrders({ limit: 20 });

  const customerOrders = orders?.data?.filter((o) => o.customerId === customerId) ?? [];

  useLayoutEffect(() => {
    navigation.setOptions({
      title: customer?.name ?? "Customer",
      headerStyle: { backgroundColor: colors.card },
      headerTintColor: colors.foreground,
      headerTitleStyle: { fontFamily: "Inter_700Bold" },
    });
  }, [navigation, customer, colors]);

  if (isLoading) return <LoadingState />;

  if (!customer) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}>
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
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={false} onRefresh={() => void refetch()} tintColor={colors.primary} />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Profile Card */}
      <View
        style={[
          styles.profileCard,
          { backgroundColor: colors.primary, borderRadius: colors.radius },
        ]}
      >
        <View style={[styles.profileAvatar, { backgroundColor: colors.primaryForeground + "20" }]}>
          <Text style={[styles.profileAvatarText, { color: colors.primaryForeground }]}>
            {customer.name.charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.profileName, { color: colors.primaryForeground }]}>{customer.name}</Text>
        <Text style={[styles.profilePhone, { color: colors.primaryForeground, opacity: 0.8 }]}>
          {customer.phone}
        </Text>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <QuickActionBtn icon="phone" label="Call" onPress={handleCall} color={colors.primaryForeground} />
          <QuickActionBtn icon="message-circle" label="WhatsApp" onPress={handleWhatsApp} color={colors.primaryForeground} />
          <QuickActionBtn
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
            <StatBox label="Avg. Order" value={`₹${Math.round(stats.avgOrderValue).toLocaleString("en-IN")}`} />
          )}
        </View>
      )}

      {/* Contact Info */}
      <View
        style={[
          styles.section,
          { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
        ]}
      >
        <SectionTitle title="Contact Info" />
        {customer.email && <Row label="Email" value={customer.email} />}
        {customer.address && <Row label="Address" value={customer.address} />}
        {customer.dob && (
          <Row
            label="Birthday"
            value={new Date(customer.dob).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}
          />
        )}
        {customer.notes && <Row label="Notes" value={customer.notes} />}
      </View>

      {/* Recent Orders */}
      {customerOrders.length > 0 && (
        <View
          style={[
            styles.section,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <SectionTitle title="Recent Orders" />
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
                <Text style={[styles.orderNum, { color: colors.foreground }]}>
                  {order.orderNumber}
                </Text>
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
        </View>
      )}
    </ScrollView>
  );
}

function QuickActionBtn({
  icon,
  label,
  onPress,
  color,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  color: string;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.qab, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.qabIcon, { backgroundColor: color + "20" }]}>
        <Feather name={icon as Parameters<typeof Feather>[0]["name"]} size={18} color={color} />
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

function SectionTitle({ title }: { title: string }) {
  const colors = useColors();
  return (
    <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
      {title.toUpperCase()}
    </Text>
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
  qabIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  qabLabel: { fontSize: 11, fontFamily: "Inter_500Medium" },
  statsRow: { flexDirection: "row", gap: 10, paddingHorizontal: 16 },
  statBox: { flex: 1, padding: 14, borderWidth: 1, alignItems: "center", gap: 2 },
  statValue: { fontSize: 18, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  section: { marginHorizontal: 16, padding: 16, borderWidth: 1, gap: 10 },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
  rowLabel: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  rowValue: { fontSize: 13, fontFamily: "Inter_500Medium", flex: 2, textAlign: "right" },
  orderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, paddingTop: 10 },
  orderRowLeft: { gap: 2 },
  orderRowRight: { alignItems: "flex-end", gap: 4 },
  orderNum: { fontSize: 13, fontFamily: "Inter_700Bold" },
  orderType: { fontSize: 12, fontFamily: "Inter_400Regular" },
  orderAmount: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
