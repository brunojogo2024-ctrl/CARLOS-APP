import { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";

export default function Scanner() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const lockRef = useRef(false);

  useEffect(() => {
    if (!permission) return;
    if (!permission.granted && permission.canAskAgain) {
      requestPermission();
    }
  }, [permission, requestPermission]);

  function handleBarcode(result: { type: string; data: string }) {
    if (lockRef.current || scanned) return;
    lockRef.current = true;
    setScanned(true);
    router.replace({ pathname: "/validate", params: { code: result.data } });
  }

  if (!permission) {
    return (
      <SafeAreaView style={styles.root}>
        <ActivityIndicator color={colors.brand} size="large" />
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.permWrap} testID="scanner-permission">
          <Ionicons name="camera-outline" size={64} color={colors.brand} />
          <Text style={styles.permTitle}>Permissão da Câmara</Text>
          <Text style={styles.permTxt}>
            É necessário acesso à câmara para ler os QR codes dos pontos de ronda.
          </Text>
          <Pressable onPress={requestPermission} style={styles.primaryBtn} testID="request-permission-btn">
            <Text style={styles.primaryTxt}>PERMITIR CÂMARA</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={styles.linkBtn}>
            <Text style={styles.linkTxt}>Voltar</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root} testID="scanner-screen">
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        onBarcodeScanned={scanned ? undefined : handleBarcode}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
      />
      {/* Overlay */}
      <SafeAreaView style={styles.overlay} edges={["top", "bottom"]} pointerEvents="box-none">
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.iconBtn} testID="scanner-close-btn">
            <Ionicons name="close" size={28} color="#fff" />
          </Pressable>
          <Text style={styles.topTxt}>Aponte para o QR Code</Text>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.cutoutWrap}>
          <View style={styles.cutout}>
            <Corner style={{ top: -2, left: -2, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 8 }} />
            <Corner style={{ top: -2, right: -2, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 8 }} />
            <Corner style={{ bottom: -2, left: -2, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 8 }} />
            <Corner style={{ bottom: -2, right: -2, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 8 }} />
          </View>
        </View>

        <View style={styles.bottomBar}>
          <Text style={styles.hint}>Mantenha o QR dentro da área brilhante</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Corner({ style }: { style: any }) {
  return <View style={[{ position: "absolute", width: 28, height: 28, borderColor: colors.brand }, style]} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  overlay: { flex: 1, justifyContent: "space-between" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, paddingVertical: spacing.md, backgroundColor: "rgba(15,17,21,0.55)" },
  topTxt: { color: "#fff", fontSize: fontSize.lg, fontWeight: "700", flex: 1, textAlign: "center" },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  cutoutWrap: { alignItems: "center", justifyContent: "center" },
  cutout: { width: 260, height: 260, borderWidth: 1, borderColor: "rgba(255,255,255,0.25)", borderRadius: 8 },
  bottomBar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.lg, backgroundColor: "rgba(15,17,21,0.55)", alignItems: "center" },
  hint: { color: "#fff", fontSize: fontSize.base, opacity: 0.9 },
  permWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.md },
  permTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "800", marginTop: spacing.md },
  permTxt: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, textAlign: "center", lineHeight: 22 },
  primaryBtn: { backgroundColor: colors.brand, paddingHorizontal: spacing.xl, paddingVertical: spacing.lg, borderRadius: radius.md, marginTop: spacing.lg },
  primaryTxt: { color: colors.onBrandPrimary, fontWeight: "800", letterSpacing: 1 },
  linkBtn: { padding: spacing.md },
  linkTxt: { color: colors.onSurfaceTertiary },
});
