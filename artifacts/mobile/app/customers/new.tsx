import { useCreateCustomer } from "@workspace/api-client-react";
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

export default function NewCustomerScreen() {
  const colors = useColors();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");

  const createCustomer = useCreateCustomer();
  const isLoading = createCustomer.isPending;

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert("Missing", "Please enter the customer's name.");
      return;
    }
    if (!phone.trim()) {
      Alert.alert("Missing", "Please enter a phone number.");
      return;
    }
    try {
      await createCustomer.mutateAsync({
        data: {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          address: address.trim() || undefined,
          notes: notes.trim() || undefined,
        },
      });
      void queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      void queryClient.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
      router.back();
    } catch {
      Alert.alert("Error", "Could not create customer. Please try again.");
    }
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Field label="Full Name *" value={name} onChangeText={setName} placeholder="Customer name" />
      <Field
        label="Phone *"
        value={phone}
        onChangeText={setPhone}
        placeholder="+91 98765 43210"
        keyboardType="phone-pad"
      />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="customer@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Field
        label="Address"
        value={address}
        onChangeText={setAddress}
        placeholder="House / Street / City"
        multiline
      />
      <Field
        label="Notes"
        value={notes}
        onChangeText={setNotes}
        placeholder="Any special preferences or notes…"
        multiline
      />

      <Pressable
        onPress={handleSubmit}
        disabled={isLoading}
        style={({ pressed }) => [
          styles.submitBtn,
          { backgroundColor: colors.primary, borderRadius: colors.radius, opacity: pressed || isLoading ? 0.7 : 1 },
        ]}
        testID="submit-customer-button"
      >
        <Text style={[styles.submitText, { color: colors.primaryForeground }]}>
          {isLoading ? "Saving…" : "Add Customer"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "email-address" | "phone-pad";
  autoCapitalize?: "none" | "sentences";
  multiline?: boolean;
}

function Field({ label, value, onChangeText, placeholder, keyboardType, autoCapitalize, multiline }: FieldProps) {
  const colors = useColors();
  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        keyboardType={keyboardType ?? "default"}
        autoCapitalize={autoCapitalize ?? "sentences"}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
        style={[
          styles.input,
          multiline && styles.textarea,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            color: colors.foreground,
            borderRadius: colors.radius,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 18, paddingBottom: 48 },
  group: { gap: 6 },
  label: { fontSize: 13, fontFamily: "Inter_500Medium" },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  textarea: { height: 80, textAlignVertical: "top", paddingTop: 12 },
  submitBtn: { padding: 16, alignItems: "center", marginTop: 4 },
  submitText: { fontSize: 16, fontFamily: "Inter_700Bold" },
});
