import { useLogin, useRegisterTenant } from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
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

type Tab = "login" | "register";

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { setAuth } = useAuth();

  const [tab, setTab] = useState<Tab>("login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [phone, setPhone] = useState("");

  const loginMutation = useLogin();
  const registerMutation = useRegisterTenant();

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert("Missing fields", "Please enter your email and password.");
      return;
    }
    try {
      const res = await loginMutation.mutateAsync({ data: { email: email.trim(), password } });
      await setAuth(res.token, res.user);
      router.replace("/scan");
    } catch {
      Alert.alert("Login failed", "Invalid email or password. Please try again.");
    }
  };

  const handleRegister = async () => {
    if (!shopName.trim() || !ownerName.trim() || !regEmail.trim() || !regPassword || !phone.trim()) {
      Alert.alert("Missing fields", "Please fill in all fields.");
      return;
    }
    try {
      const res = await registerMutation.mutateAsync({
        data: {
          shopName: shopName.trim(),
          ownerName: ownerName.trim(),
          email: regEmail.trim(),
          password: regPassword,
          phone: phone.trim(),
        },
      });
      await setAuth(res.token, res.user);
      router.replace("/scan");
    } catch {
      Alert.alert("Registration failed", "Could not create your account. Please try again.");
    }
  };

  const handleDemoLogin = async () => {
    try {
      await setAuth("demo-token", {
        id: 1,
        name: "Demo Owner",
        email: "demo@stitchflow.com",
        role: "owner",
        tenantId: 1,
        tenantName: "Demo Boutique",
      });
      router.replace("/scan");
    } catch {
      Alert.alert("Demo login failed", "Unable to sign in with the demo account.");
    }
  };

  const handleMasterTailorLogin = async () => {
    try {
      await setAuth("demo-tailor-token", {
        id: 2,
        name: "Master Tailor",
        email: "master-tailor@stitchflow.com",
        role: "tailor",
        tenantId: 1,
        tenantName: "Demo Boutique",
      });
      router.replace("/work");
    } catch {
      Alert.alert("Demo login failed", "Unable to sign in with the master tailor demo account.");
    }
  };

  const isLoading = loginMutation.isPending || registerMutation.isPending;

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: topPad + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo / Brand */}
        <View style={styles.brand}>
          <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
            <Text style={[styles.logoText, { color: colors.primaryForeground }]}>SF</Text>
          </View>
          <Text style={[styles.appName, { color: colors.foreground }]}>StitchFlow</Text>
          <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            Your boutique, beautifully managed
          </Text>
        </View>

        {/* Tab Switcher */}
        <View style={[styles.tabRow, { backgroundColor: colors.secondary, borderRadius: colors.radius }]}>
          {(["login", "register"] as Tab[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: tab === t ? colors.card : "transparent",
                  borderRadius: colors.radius - 2,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabBtnText,
                  { color: tab === t ? colors.foreground : colors.mutedForeground },
                ]}
              >
                {t === "login" ? "Sign In" : "New Shop"}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Login Form */}
        {tab === "login" && (
          <View style={styles.form}>
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry
            />
            <ActionButton
              label={isLoading ? "Signing in…" : "Sign In"}
              onPress={handleLogin}
              disabled={isLoading}
              primary
            />
            <ActionButton
              label="Use Demo Account"
              onPress={handleDemoLogin}
              disabled={isLoading}
            />
            <ActionButton
              label="Use Master Tailor Demo"
              onPress={handleMasterTailorLogin}
              disabled={isLoading}
            />
          </View>
        )}

        {/* Register Form */}
        {tab === "register" && (
          <View style={styles.form}>
            <Field label="Shop Name" value={shopName} onChangeText={setShopName} placeholder="Elegance Boutique" />
            <Field label="Owner Name" value={ownerName} onChangeText={setOwnerName} placeholder="Your full name" />
            <Field
              label="Email"
              value={regEmail}
              onChangeText={setRegEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field
              label="Password"
              value={regPassword}
              onChangeText={setRegPassword}
              placeholder="Choose a strong password"
              secureTextEntry
            />
            <Field
              label="Phone"
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98765 43210"
              keyboardType="phone-pad"
            />
            <ActionButton
              label={isLoading ? "Creating shop…" : "Create Shop"}
              onPress={handleRegister}
              disabled={isLoading}
              primary
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────
interface FieldProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "phone-pad";
  autoCapitalize?: "none" | "sentences";
}

function Field({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, autoCapitalize }: FieldProps) {
  const colors = useColors();
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType ?? "default"}
        autoCapitalize={autoCapitalize ?? "sentences"}
        style={[
          styles.input,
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

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
}

function ActionButton({ label, onPress, disabled, primary }: ActionButtonProps) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.actionBtn,
        {
          backgroundColor: primary ? colors.primary : colors.secondary,
          borderRadius: colors.radius,
          opacity: pressed || disabled ? 0.7 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.actionBtnText,
          { color: primary ? colors.primaryForeground : colors.foreground },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingBottom: 48 },
  brand: { alignItems: "center", marginBottom: 36 },
  logoBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  logoText: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: -1 },
  appName: { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: -0.8, marginBottom: 4 },
  tagline: { fontSize: 14, fontFamily: "Inter_400Regular" },
  tabRow: { flexDirection: "row", padding: 4, marginBottom: 28 },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  tabBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  form: { gap: 16 },
  fieldWrap: { gap: 6 },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  actionBtn: {
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 4,
  },
  actionBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
