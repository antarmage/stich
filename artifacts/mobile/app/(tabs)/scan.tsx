import { CameraView, useCameraPermissions } from "expo-camera";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useRef, useCallback, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

function extractOrderNumber(raw: string): string {
  const urlMatch = raw.match(/\/track\/([A-Za-z0-9-]+)\/?(\?.*)?$/);
  if (urlMatch) return urlMatch[1].toUpperCase();
  if (/^[A-Za-z0-9-]+$/.test(raw.trim())) return raw.trim().toUpperCase();
  return "";
}

export default function ScanScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState("");
  const cooldown = useRef(false);

  const handleBarcode = useCallback(
    ({ data }: { data: string }) => {
      if (cooldown.current) return;
      const num = extractOrderNumber(data);
      if (!num) return;
      cooldown.current = true;
      router.push(`/track/${num}`);
      setTimeout(() => {
        cooldown.current = false;
      }, 2500);
    },
    [router]
  );

  const handleManual = () => {
    const num = manual.trim().toUpperCase();
    if (num) {
      router.push(`/track/${num}`);
      setManual("");
    }
  };

  if (Platform.OS === "web") {
    return (
      <View style={[styles.webRoot, { backgroundColor: colors.background, paddingTop: 67 + 40 }]}>
        <View style={[styles.webIconBox, { backgroundColor: colors.primary + "15" }]}>
          <Feather name="maximize" size={40} color={colors.primary} />
        </View>
        <Text style={[styles.webTitle, { color: colors.foreground }]}>Scan Order Tag</Text>
        <Text style={[styles.webSub, { color: colors.mutedForeground }]}>
          Enter the order number from the printed tag
        </Text>
        <View style={styles.webRow}>
          <TextInput
            value={manual}
            onChangeText={setManual}
            placeholder="e.g. SF-0001"
            placeholderTextColor={colors.mutedForeground}
            style={[
              styles.webInput,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.foreground,
                borderRadius: colors.radius,
              },
            ]}
            onSubmitEditing={handleManual}
            autoCapitalize="characters"
          />
          <Pressable
            onPress={handleManual}
            style={[styles.webBtn, { backgroundColor: colors.primary, borderRadius: colors.radius }]}
          >
            <Feather name="search" size={18} color="#fff" />
          </Pressable>
        </View>
      </View>
    );
  }

  if (!permission) {
    return <View style={[styles.root, { backgroundColor: "#000" }]} />;
  }

  if (!permission.granted) {
    return (
      <View style={[styles.permRoot, { backgroundColor: colors.background }]}>
        <View style={[styles.permIcon, { backgroundColor: colors.primary + "15" }]}>
          <Feather name="camera" size={36} color={colors.primary} />
        </View>
        <Text style={[styles.permTitle, { color: colors.foreground }]}>Camera Access Needed</Text>
        <Text style={[styles.permSub, { color: colors.mutedForeground }]}>
          To scan order QR tags, allow camera access
        </Text>
        <Pressable
          onPress={() => void requestPermission()}
          style={[styles.permBtn, { backgroundColor: colors.primary, borderRadius: colors.radius }]}
        >
          <Text style={[styles.permBtnText, { color: colors.primaryForeground }]}>Allow Camera</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={handleBarcode}
      />

      {/* Dark overlay with hole */}
      <View style={[styles.topShade, { height: insets.top + 80 }]} />
      <View style={[styles.bottomShade, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.manualRow}>
          <TextInput
            value={manual}
            onChangeText={setManual}
            placeholder="Enter order number"
            placeholderTextColor="rgba(255,255,255,0.5)"
            style={styles.manualInput}
            onSubmitEditing={handleManual}
            autoCapitalize="characters"
            returnKeyType="search"
          />
          <Pressable onPress={handleManual} style={styles.manualBtn}>
            <Feather name="arrow-right" size={18} color="#fff" />
          </Pressable>
        </View>
      </View>

      {/* Viewfinder overlay */}
      <View style={styles.overlay}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <Text style={styles.headerTitle}>Scan Order Tag</Text>
          <Text style={styles.headerSub}>{user?.name ?? ""}</Text>
        </View>

        {/* Corner frame */}
        <View style={styles.frame}>
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </View>

        <Text style={styles.hint}>Point camera at the QR code on the order tag</Text>
      </View>
    </View>
  );
}

const CORNER = 22;
const FRAME = 220;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  topShade: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  bottomShade: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingTop: 20,
    paddingHorizontal: 24,
  },
  header: {
    position: "absolute",
    top: 0,
    alignItems: "center",
  },
  headerTitle: {
    color: "#fff",
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.4,
  },
  headerSub: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 3,
  },
  frame: {
    width: FRAME,
    height: FRAME,
  },
  corner: {
    position: "absolute",
    width: CORNER,
    height: CORNER,
    borderColor: "#fff",
    borderWidth: 3,
  },
  tl: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 6 },
  tr: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 6 },
  bl: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 6 },
  br: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 6 },
  hint: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 24,
    textAlign: "center",
  },
  manualRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  manualInput: {
    flex: 1,
    height: 44,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    paddingHorizontal: 14,
    color: "#fff",
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  manualBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  // Web styles
  webRoot: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 32,
  },
  webIconBox: {
    width: 88,
    height: 88,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  webTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    marginBottom: 8,
    textAlign: "center",
  },
  webSub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    marginBottom: 28,
    lineHeight: 20,
  },
  webRow: { flexDirection: "row", gap: 8, width: "100%", maxWidth: 360 },
  webInput: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  webBtn: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  // Permission styles
  permRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  permIcon: {
    width: 80,
    height: 80,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  permTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
    marginBottom: 8,
  },
  permSub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 28,
  },
  permBtn: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    alignItems: "center",
  },
  permBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
