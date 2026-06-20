import { useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, Pressable, ActivityIndicator, Modal, TextInput,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";

export default function Scanner() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState("");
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

  function submitManual() {
    const code = manualCode.trim();
    if (!code) return;
    setManualOpen(false);
    router.replace({ pathname: "/validate", params: { code } });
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
          <Pressable onPress={() => setManualOpen(true)} style={styles.manualPermBtn} testID="manual-from-perm-btn">
            <Ionicons name="keypad" size={18} color={colors.brand} />
            <Text style={styles.manualPermTxt}>Introduzir código manualmente</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={styles.linkBtn}>
            <Text style={styles.linkTxt}>Voltar</Text>
          </Pressable>
          <ManualModal
            visible={manualOpen}
            value={manualCode}
            onChange={setManualCode}
            onClose={() => setManualOpen(false)}
            onSubmit={submitManual}
          />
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
          <Pressable onPress={() => setManualOpen(true)} style={styles.manualBtn} testID="manual-entry-btn">
            <Ionicons name="keypad" size={18} color={colors.brand} />
            <Text style={styles.manualBtnTxt}>Introduzir código manualmente</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <ManualModal
        visible={manualOpen}
        value={manualCode}
        onChange={setManualCode}
        onClose={() => setManualOpen(false)}
        onSubmit={submitManual}
      />
    </View>
  );
}

function ManualModal({
  visible, value, onChange, onClose, onSubmit,
}: { visible: boolean; value: string; onChange: (v: string) => void; onClose: () => void; onSubmit: () => void; }) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalRoot}>
        <Pressable style={styles.modalBackdrop} onPress={onClose} />
        <View style={styles.modalSheet}>
          <View style={styles.handle} />
          <Text style={styles.modalTitle}>Introduzir Código QR</Text>
          <Text style={styles.modalHint}>Caso o QR esteja danificado ou não consigas ler com a câmara.</Text>
          <TextInput
            value={value}
            onChangeText={onChange}
            placeholder="ex: RONDA-PT01"
            placeholderTextColor={colors.onSurfaceTertiary}
            style={styles.modalInput}
            autoCapitalize="characters"
            autoFocus
            returnKeyType="done"
            onSubmitEditing={onSubmit}
            testID="manual-code-input"
          />
          <View style={styles.modalRow}>
            <Pressable onPress={onClose} style={[styles.modalBtn, styles.modalBtnSecondary]}>
              <Text style={styles.modalBtnSecondaryTxt}>CANCELAR</Text>
            </Pressable>
            <Pressable
              onPress={onSubmit}
              style={[styles.modalBtn, styles.modalBtnPrimary, !value.trim() && { opacity: 0.5 }]}
              disabled={!value.trim()}
              testID="manual-submit-btn"
            >
              <Text style={styles.modalBtnPrimaryTxt}>CONFIRMAR</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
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
  bottomBar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.lg, backgroundColor: "rgba(15,17,21,0.65)", alignItems: "center", gap: spacing.md },
  hint: { color: "#fff", fontSize: fontSize.base, opacity: 0.9 },
  manualBtn: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand },
  manualBtnTxt: { color: colors.brand, fontWeight: "700", letterSpacing: 0.5 },
  permWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.md },
  permTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "800", marginTop: spacing.md },
  permTxt: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, textAlign: "center", lineHeight: 22 },
  primaryBtn: { backgroundColor: colors.brand, paddingHorizontal: spacing.xl, paddingVertical: spacing.lg, borderRadius: radius.md, marginTop: spacing.lg },
  primaryTxt: { color: colors.onBrandPrimary, fontWeight: "800", letterSpacing: 1 },
  manualPermBtn: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand, marginTop: spacing.sm },
  manualPermTxt: { color: colors.brand, fontWeight: "700" },
  linkBtn: { padding: spacing.md },
  linkTxt: { color: colors.onSurfaceTertiary },
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.6)" },
  modalSheet: { backgroundColor: colors.surfaceSecondary, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderStrong },
  handle: { width: 44, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, alignSelf: "center", marginBottom: spacing.sm },
  modalTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "800" },
  modalHint: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginBottom: spacing.sm },
  modalInput: { backgroundColor: colors.surface, color: colors.onSurface, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, fontSize: fontSize.lg, borderWidth: 1, borderColor: colors.border },
  modalRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.sm },
  modalBtn: { flex: 1, paddingVertical: 14, alignItems: "center", justifyContent: "center", borderRadius: radius.md },
  modalBtnPrimary: { backgroundColor: colors.brand },
  modalBtnPrimaryTxt: { color: colors.onBrandPrimary, fontWeight: "800", letterSpacing: 1 },
  modalBtnSecondary: { backgroundColor: colors.surfaceTertiary, borderWidth: 1, borderColor: colors.borderStrong },
  modalBtnSecondaryTxt: { color: colors.onSurface, fontWeight: "700", letterSpacing: 1 },
});
