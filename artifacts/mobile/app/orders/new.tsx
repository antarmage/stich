import {
  useCreateOrder,
  useListCustomers,
  useListStaff,
} from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";

import { useColors } from "@/hooks/useColors";

const PRIORITIES = ["low", "normal", "high"];
const GARMENT_TYPES = [
  "Shirt", "Kurta", "Salwar Kameez", "Saree Blouse", "Lehenga",
  "Pants/Trousers", "Suit", "Sherwani", "Dress", "Other",
];

export default function NewOrderScreen() {
  const colors = useColors();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [customerId, setCustomerId] = useState<number | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [garmentType, setGarmentType] = useState("");
  const [customGarment, setCustomGarment] = useState("");
  const [priority, setPriority] = useState("normal");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [advance, setAdvance] = useState("");
  const [total, setTotal] = useState("");
  const [notes, setNotes] = useState("");

  const { data: customersData } = useListCustomers(
    customerSearch ? { search: customerSearch, limit: 5 } : { limit: 5 },
  );
  const { data: staffData } = useListStaff();
  const createOrder = useCreateOrder();

  const customers = customersData?.data ?? [];
  const selectedCustomer = customers.find((c) => c.id === customerId);

  const handleSubmit = async () => {
    if (!customerId) {
      Alert.alert("Missing", "Please select a customer.");
      return;
    }
    const gt = garmentType === "Other" ? customGarment : garmentType;
    if (!gt) {
      Alert.alert("Missing", "Please select or enter a garment type.");
      return;
    }
    try {
      await createOrder.mutateAsync({
        data: {
          customerId,
          garmentType: gt,
          priority,
          promisedDeliveryDate: deliveryDate || undefined,
          advanceAmount: advance ? Number(advance) : undefined,
          totalAmount: total ? Number(total) : undefined,
          notes: notes || undefined,
        },
      });
      void queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      void queryClient.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
      router.back();
    } catch {
      Alert.alert("Error", "Could not create the order. Please try again.");
    }
  };

  const isLoading = createOrder.isPending;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Customer */}
      <View style={styles.group}>
        <Label text="Customer *" />
        <TextInput
          value={selectedCustomer ? selectedCustomer.name : customerSearch}
          onChangeText={(v) => {
            setCustomerSearch(v);
            setCustomerId(null);
          }}
          placeholder="Search customer…"
          placeholderTextColor={colors.mutedForeground}
          style={[
            styles.input,
            { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius },
          ]}
        />
        {!customerId && customers.length > 0 && (
          <View style={[styles.dropdown, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
            {customers.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => { setCustomerId(c.id); setCustomerSearch(c.name); }}
                style={({ pressed }) => [styles.dropdownItem, { opacity: pressed ? 0.7 : 1, borderBottomColor: colors.border }]}
              >
                <Text style={[styles.dropdownText, { color: colors.foreground }]}>{c.name}</Text>
                <Text style={[styles.dropdownSub, { color: colors.mutedForeground }]}>{c.phone}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* Garment Type */}
      <View style={styles.group}>
        <Label text="Garment Type *" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipRow}>
            {GARMENT_TYPES.map((g) => (
              <Pressable
                key={g}
                onPress={() => setGarmentType(g)}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: garmentType === g ? colors.primary : colors.secondary,
                    borderColor: garmentType === g ? colors.primary : colors.border,
                    borderRadius: 99,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: garmentType === g ? colors.primaryForeground : colors.foreground }]}>
                  {g}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
        {garmentType === "Other" && (
          <TextInput
            value={customGarment}
            onChangeText={setCustomGarment}
            placeholder="Enter garment type"
            placeholderTextColor={colors.mutedForeground}
            style={[
              styles.input,
              { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius },
            ]}
          />
        )}
      </View>

      {/* Priority */}
      <View style={styles.group}>
        <Label text="Priority" />
        <View style={styles.chipRow}>
          {PRIORITIES.map((p) => (
            <Pressable
              key={p}
              onPress={() => setPriority(p)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: priority === p ? colors.primary : colors.secondary,
                  borderColor: priority === p ? colors.primary : colors.border,
                  borderRadius: 99,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: priority === p ? colors.primaryForeground : colors.foreground }]}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Delivery Date */}
      <View style={styles.group}>
        <Label text="Delivery Date (YYYY-MM-DD)" />
        <TextInput
          value={deliveryDate}
          onChangeText={setDeliveryDate}
          placeholder="2025-12-31"
          placeholderTextColor={colors.mutedForeground}
          style={[
            styles.input,
            { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius },
          ]}
        />
      </View>

      {/* Amounts */}
      <View style={styles.row}>
        <View style={[styles.group, { flex: 1 }]}>
          <Label text="Advance (₹)" />
          <TextInput
            value={advance}
            onChangeText={setAdvance}
            placeholder="0"
            placeholderTextColor={colors.mutedForeground}
            keyboardType="numeric"
            style={[
              styles.input,
              { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius },
            ]}
          />
        </View>
        <View style={[styles.group, { flex: 1 }]}>
          <Label text="Total Amount (₹)" />
          <TextInput
            value={total}
            onChangeText={setTotal}
            placeholder="0"
            placeholderTextColor={colors.mutedForeground}
            keyboardType="numeric"
            style={[
              styles.input,
              { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius },
            ]}
          />
        </View>
      </View>

      {/* Notes */}
      <View style={styles.group}>
        <Label text="Notes" />
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Special instructions, measurements reference…"
          placeholderTextColor={colors.mutedForeground}
          multiline
          numberOfLines={3}
          style={[
            styles.input,
            styles.textarea,
            { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, borderRadius: colors.radius },
          ]}
        />
      </View>

      {/* Submit */}
      <Pressable
        onPress={handleSubmit}
        disabled={isLoading}
        style={({ pressed }) => [
          styles.submitBtn,
          { backgroundColor: colors.primary, borderRadius: colors.radius, opacity: pressed || isLoading ? 0.7 : 1 },
        ]}
        testID="submit-order-button"
      >
        <Text style={[styles.submitText, { color: colors.primaryForeground }]}>
          {isLoading ? "Creating…" : "Create Order"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

function Label({ text }: { text: string }) {
  const colors = useColors();
  return <Text style={[styles.label, { color: colors.mutedForeground }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 20, paddingBottom: 48 },
  group: { gap: 8 },
  label: { fontSize: 13, fontFamily: "Inter_500Medium" },
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontFamily: "Inter_400Regular" },
  textarea: { height: 88, textAlignVertical: "top", paddingTop: 12 },
  row: { flexDirection: "row", gap: 12 },
  dropdown: { borderWidth: 1, marginTop: -4 },
  dropdownItem: { padding: 12, borderBottomWidth: 1, gap: 2 },
  dropdownText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  dropdownSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  chipRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  chipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  submitBtn: { padding: 16, alignItems: "center" },
  submitText: { fontSize: 16, fontFamily: "Inter_700Bold" },
});
