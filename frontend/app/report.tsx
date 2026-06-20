import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Linking, Platform,
  TextInput, KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { router, useFocusEffect } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";
import { session, type GuardSession } from "@/src/session";
import { api } from "@/src/api";

export default function Report() {
  const [sess, setSess] = useState<GuardSession | null>(null);
  const [totalCheckpoints, setTotalCheckpoints] = useState(0);
  const [contact, setContact] = useState("");
  const [clientName, setClientName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const s = await session.load();
    setSess(s);
    if (s) {
      setContact(s.clientContact || "");
      setClientName(s.clientName || "");
    }
    try {
      const cps = await api.listCheckpoints();
      setTotalCheckpoints(cps.length);
    } catch {}
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!sess) {
    return (
      <SafeAreaView style={styles.root}>
        <ActivityIndicator color={colors.brand} size="large" style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  const buildReportText = () => {
    const startDate = new Date(sess.startedAt);
    const lines: string[] = [];
    lines.push("RELATÓRIO DE RONDA - RondaSegura");
    lines.push("────────────────────────────");
    lines.push(`Segurança: ${sess.firstName} ${sess.lastName}`);
    lines.push(`Nº Mecanográfico: ${sess.employeeId}`);
    if (clientName) lines.push(`Cliente: ${clientName}`);
    lines.push(`Início: ${startDate.toLocaleString("pt-PT")}`);
    lines.push(`Fim: ${new Date().toLocaleString("pt-PT")}`);
    lines.push(`Pontos validados: ${sess.scans.length}/${totalCheckpoints}`);
    lines.push("");
    lines.push("PONTOS VALIDADOS:");
    sess.scans.forEach((s, i) => {
      const t = new Date(s.scanned_at).toLocaleTimeString("pt-PT");
      lines.push(`${i + 1}. ${s.checkpoint_name || s.qr_code} [${t}]`);
      if (s.latitude && s.longitude) lines.push(`   GPS: ${s.latitude.toFixed(5)}, ${s.longitude.toFixed(5)}`);
      if (s.note) lines.push(`   Nota: ${s.note}`);
    });
    return lines.join("\n");
  };

  async function persistRound() {
    if (submitted) return true;
    setSubmitting(true);
    try {
      await api.createRound({
        guard_first_name: sess!.firstName,
        guard_last_name: sess!.lastName,
        guard_employee_id: sess!.employeeId,
        client_contact: contact,
        client_name: clientName,
        started_at: sess!.startedAt,
        finished_at: new Date().toISOString(),
        scans: sess!.scans,
      });
      setSubmitted(true);
      setSubmitting(false);
      return true;
    } catch (e: any) {
      setError(e.message || "Erro ao guardar relatório");
      setSubmitting(false);
      return false;
    }
  }

  async function sendWhatsApp() {
    setError("");
    if (!contact.trim()) { setError("Indique o contacto do cliente"); return; }
    const ok = await persistRound();
    if (!ok) return;
    // If photos exist, generate PDF and use native share so user can pick WhatsApp & attach the file
    const hasPhotos = sess!.scans.some((s) => !!s.photo_base64);
    if (hasPhotos) {
      const uri = await generatePDF();
      if (!uri) return;
      try {
        const available = await Sharing.isAvailableAsync();
        if (!available) {
          setError("Partilha indisponível neste dispositivo");
          return;
        }
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          dialogTitle: "Partilhar Relatório de Ronda",
          UTI: "com.adobe.pdf",
        });
      } catch (e: any) {
        setError("Não foi possível abrir o partilhador: " + e.message);
      }
      return;
    }
    // No photos — text-only via wa.me
    let raw = contact.replace(/[^\d+]/g, "");
    if (raw.startsWith("00")) raw = "+" + raw.slice(2);
    if (!raw.startsWith("+")) {
      raw = raw.replace(/^0+/, "");
      raw = "+351" + raw;
    }
    const phone = raw.slice(1);
    const text = encodeURIComponent(buildReportText());
    Linking.openURL(`https://wa.me/${phone}?text=${text}`).catch(() => setError("Não foi possível abrir o WhatsApp"));
  }

  async function sendEmail() {
    setError("");
    if (!contact.trim()) { setError("Indique o email do cliente"); return; }
    const ok = await persistRound();
    if (!ok) return;
    const hasPhotos = sess!.scans.some((s) => !!s.photo_base64);
    if (hasPhotos) {
      const uri = await generatePDF();
      if (!uri) return;
      try {
        const available = await Sharing.isAvailableAsync();
        if (!available) {
          setError("Partilha indisponível neste dispositivo");
          return;
        }
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          dialogTitle: "Partilhar Relatório de Ronda",
          UTI: "com.adobe.pdf",
        });
      } catch (e: any) {
        setError("Não foi possível abrir o partilhador: " + e.message);
      }
      return;
    }
    const subject = encodeURIComponent(`Relatório de Ronda - ${sess!.firstName} ${sess!.lastName}`);
    const body = encodeURIComponent(buildReportText());
    Linking.openURL(`mailto:${contact}?subject=${subject}&body=${body}`).catch(() => setError("Não foi possível abrir o email"));
  }

  async function endShift() {
    await persistRound();
    await session.clear();
    router.replace("/");
  }

  const totalValidated = sess.scans.length;
  const percent = totalCheckpoints > 0 ? Math.round((totalValidated / totalCheckpoints) * 100) : 0;

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]} testID="report-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12} testID="report-back-btn">
            <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.headerTitle}>Relatório Final</Text>
          <View style={{ width: 26 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Big metric */}
          <View style={styles.bigMetric}>
            <Text style={styles.bigNumber} testID="big-metric">{totalValidated}/{totalCheckpoints}</Text>
            <Text style={styles.bigLabel}>Pontos Validados ({percent}%)</Text>
          </View>

          {/* Guard summary */}
          <View style={styles.summaryCard}>
            <Row k="SEGURANÇA" v={`${sess.firstName} ${sess.lastName}`} />
            <Row k="Nº MECANO." v={sess.employeeId} />
            <Row k="INÍCIO" v={new Date(sess.startedAt).toLocaleString("pt-PT")} />
            <Row k="FIM" v={new Date().toLocaleString("pt-PT")} last />
          </View>

          {/* Scanned list */}
          <Text style={styles.sectionLabel}>PONTOS VALIDADOS</Text>
          {sess.scans.length === 0 ? (
            <Text style={styles.emptyTxt}>Nenhum ponto validado nesta ronda.</Text>
          ) : (
            <View style={styles.scansList}>
              {sess.scans.map((s, i) => (
                <View key={s.qr_code + i} style={styles.scanRow} testID={`scan-row-${i}`}>
                  <View style={styles.scanIdx}><Text style={styles.scanIdxTxt}>{i + 1}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.scanName}>{s.checkpoint_name || s.qr_code}</Text>
                    <Text style={styles.scanMeta}>
                      {new Date(s.scanned_at).toLocaleTimeString("pt-PT")}
                      {s.latitude ? `  ·  ${s.latitude.toFixed(4)}, ${s.longitude?.toFixed(4)}` : ""}
                    </Text>
                    {s.note ? <Text style={styles.scanNote}>"{s.note}"</Text> : null}
                  </View>
                  <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                </View>
              ))}
            </View>
          )}

          {/* Send-to inputs */}
          <Text style={styles.sectionLabel}>ENVIAR AO CLIENTE</Text>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Nome do Cliente</Text>
            <TextInput
              value={clientName}
              onChangeText={setClientName}
              placeholder="ex: Fábrica ABC"
              placeholderTextColor={colors.onSurfaceTertiary}
              style={styles.input}
              testID="report-client-name"
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Contacto (WhatsApp/Email)</Text>
            <TextInput
              value={contact}
              onChangeText={setContact}
              placeholder="9XX XXX XXX  ou  email@cliente.pt"
              placeholderTextColor={colors.onSurfaceTertiary}
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
              testID="report-contact"
            />
          </View>

          {error ? <Text style={styles.error} testID="report-error">{error}</Text> : null}
          {submitted ? <Text style={styles.success} testID="report-success">Relatório guardado no sistema.</Text> : null}
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.btnRow}>
            <Pressable
              style={({ pressed }) => [styles.whatsBtn, pressed && { opacity: 0.85 }]}
              onPress={sendWhatsApp}
              disabled={submitting}
              testID="send-whatsapp-btn"
            >
              <Ionicons name="logo-whatsapp" size={20} color={colors.onBrandPrimary} />
              <Text style={styles.btnTxtDark}>WHATSAPP</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.emailBtn, pressed && { opacity: 0.7 }]}
              onPress={sendEmail}
              disabled={submitting}
              testID="send-email-btn"
            >
              <Ionicons name="mail" size={20} color={colors.onSurface} />
              <Text style={styles.btnTxtLight}>EMAIL</Text>
            </Pressable>
          </View>
          <Pressable
            style={({ pressed }) => [styles.endBtn, pressed && { opacity: 0.7 }]}
            onPress={endShift}
            disabled={submitting}
            testID="end-shift-btn"
          >
            {submitting ? (
              <ActivityIndicator color={colors.onSurface} />
            ) : (
              <Text style={styles.endTxt}>TERMINAR RONDA</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function Row({ k, v, last }: { k: string; v: string; last?: boolean }) {  return (
    <View style={[rowStyles.row, last && { borderBottomWidth: 0 }]}>
      <Text style={rowStyles.k}>{k}</Text>
      <Text style={rowStyles.v} numberOfLines={1}>{v}</Text>
    </View>
  );
}
const rowStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.divider },
  k: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "700", letterSpacing: 1.5, width: 110 },
  v: { color: colors.onSurface, fontSize: fontSize.base, fontWeight: "600", flex: 1, textAlign: "right" },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headerTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  scroll: { padding: spacing.lg, paddingBottom: 200, gap: spacing.lg },
  bigMetric: { alignItems: "center", paddingVertical: spacing.xl, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  bigNumber: { color: colors.brand, fontSize: 56, fontWeight: "900", letterSpacing: 2 },
  bigLabel: { color: colors.onSurfaceSecondary, fontSize: fontSize.base, marginTop: spacing.xs, textTransform: "uppercase", letterSpacing: 1 },
  summaryCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  sectionLabel: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "700", letterSpacing: 1.5 },
  emptyTxt: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, fontStyle: "italic" },
  scansList: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  scanRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.divider },
  scanIdx: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center" },
  scanIdxTxt: { color: colors.brand, fontWeight: "800" },
  scanName: { color: colors.onSurface, fontSize: fontSize.base, fontWeight: "700" },
  scanMeta: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  scanNote: { color: colors.onSurfaceSecondary, fontSize: fontSize.sm, marginTop: 2, fontStyle: "italic" },
  field: { gap: spacing.sm },
  fieldLabel: { color: colors.onSurfaceSecondary, fontSize: fontSize.sm, fontWeight: "600" },
  input: { backgroundColor: colors.surfaceSecondary, color: colors.onSurface, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, fontSize: fontSize.base, borderWidth: 1, borderColor: colors.border },
  error: { color: colors.error, fontSize: fontSize.base },
  success: { color: colors.success, fontSize: fontSize.base },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface },
  btnRow: { flexDirection: "row", gap: spacing.md },
  whatsBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 16 },
  emailBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.surfaceTertiary, borderRadius: radius.md, paddingVertical: 16, borderWidth: 1, borderColor: colors.borderStrong },
  btnTxtDark: { color: colors.onBrandPrimary, fontWeight: "800", letterSpacing: 1 },
  btnTxtLight: { color: colors.onSurface, fontWeight: "800", letterSpacing: 1 },
  endBtn: { borderRadius: radius.md, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
  endTxt: { color: colors.onSurfaceTertiary, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
});
or: colors.divider },
  headerTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  scroll: { padding: spacing.lg, paddingBottom: 200, gap: spacing.lg },
  bigMetric: { alignItems: "center", paddingVertical: spacing.xl, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  bigNumber: { color: colors.brand, fontSize: 56, fontWeight: "900", letterSpacing: 2 },
  bigLabel: { color: colors.onSurfaceSecondary, fontSize: fontSize.base, marginTop: spacing.xs, textTransform: "uppercase", letterSpacing: 1 },
  summaryCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  sectionLabel: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "700", letterSpacing: 1.5 },
  emptyTxt: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, fontStyle: "italic" },
  scansList: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  scanRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.divider },
  scanIdx: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center" },
  scanIdxTxt: { color: colors.brand, fontWeight: "800" },
  scanName: { color: colors.onSurface, fontSize: fontSize.base, fontWeight: "700" },
  scanMeta: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  scanNote: { color: colors.onSurfaceSecondary, fontSize: fontSize.sm, marginTop: 2, fontStyle: "italic" },
  field: { gap: spacing.sm },
  fieldLabel: { color: colors.onSurfaceSecondary, fontSize: fontSize.sm, fontWeight: "600" },
  input: { backgroundColor: colors.surfaceSecondary, color: colors.onSurface, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, fontSize: fontSize.base, borderWidth: 1, borderColor: colors.border },
  error: { color: colors.error, fontSize: fontSize.base },
  success: { color: colors.success, fontSize: fontSize.base },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface },
  btnRow: { flexDirection: "row", gap: spacing.md },
  whatsBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 16 },
  emailBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.surfaceTertiary, borderRadius: radius.md, paddingVertical: 16, borderWidth: 1, borderColor: colors.borderStrong },
  btnTxtDark: { color: colors.onBrandPrimary, fontWeight: "800", letterSpacing: 1 },
  btnTxtLight: { color: colors.onSurface, fontWeight: "800", letterSpacing: 1 },
  endBtn: { borderRadius: radius.md, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
  endTxt: { color: colors.onSurfaceTertiary, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
});
