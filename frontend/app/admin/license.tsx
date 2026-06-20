import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";
import { api } from "@/src/api";

export default function AdminLicense() {
  const [license, setLicense] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api.getLicense();
      setLicense(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function activate(plan: "monthly" | "annual") {
    setBusy(true); setMsg(""); setError("");
    try {
      const data = await api.activateLicense(plan);
      setLicense(data);
      setMsg(`Plano ${plan === "annual" ? "Anual" : "Mensal"} ativado com sucesso.`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    setBusy(true); setMsg(""); setError("");
    try {
      const data = await api.revokeLicense();
      setLicense(data);
      setMsg("Plano revogado.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.root}>
        <ActivityIndicator color={colors.brand} size="large" style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  const status = license?.status || "expired";
  const daysLeft = license?.days_left ?? 0;
  const activeUntil = license?.active_until ? new Date(license.active_until).toLocaleString("pt-PT") : "—";
  const trialEnds = license?.trial_ends ? new Date(license.trial_ends).toLocaleString("pt-PT") : "—";
  const statusColor = status === "active" ? colors.success : status === "trial" ? colors.warning : colors.error;
  const statusLabel = status === "active" ? "ATIVO" : status === "trial" ? "TRIAL" : "EXPIRADO";

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]} testID="admin-license-screen">
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>Gestão de Subscrição</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.statusCard}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.statusLabel, { color: statusColor }]}>{statusLabel}</Text>
            <Text style={styles.statusSub}>
              {status === "trial" ? `Trial até ${trialEnds}` : status === "active" ? `Ativo até ${activeUntil}` : "Subscrição expirada"}
            </Text>
            {(status === "active" || status === "trial") ? (
              <Text style={styles.statusSub}>{daysLeft} dia(s) restantes</Text>
            ) : null}
          </View>
        </View>

        <Text style={styles.section}>ATIVAR / RENOVAR</Text>
        <Text style={styles.hint}>Após receber o pagamento via MB Way (910283930) ou outro meio, clique no plano correspondente para adicionar 30 ou 365 dias à subscrição atual.</Text>

        <View style={styles.planCard} testID="admin-monthly-card">
          <View style={styles.planHead}>
            <Text style={styles.planName}>MENSAL</Text>
            <Text style={styles.price}>50€</Text>
          </View>
          <Text style={styles.planDesc}>Adiciona 30 dias à subscrição</Text>
          <Pressable
            onPress={() => activate("monthly")}
            disabled={busy}
            style={({ pressed }) => [styles.activateBtn, pressed && { opacity: 0.85 }, busy && { opacity: 0.5 }]}
            testID="activate-monthly-btn"
          >
            {busy ? <ActivityIndicator color={colors.onBrandPrimary} /> : (
              <>
                <Ionicons name="checkmark-circle" size={18} color={colors.onBrandPrimary} />
                <Text style={styles.activateTxt}>ATIVAR MENSAL</Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={[styles.planCard, styles.planCardHighlight]} testID="admin-annual-card">
          <View style={styles.bestBadge}><Text style={styles.bestBadgeTxt}>POUPA 150€</Text></View>
          <View style={styles.planHead}>
            <Text style={styles.planName}>ANUAL</Text>
            <Text style={styles.price}>450€</Text>
          </View>
          <Text style={styles.planDesc}>Adiciona 365 dias à subscrição</Text>
          <Pressable
            onPress={() => activate("annual")}
            disabled={busy}
            style={({ pressed }) => [styles.activateBtn, pressed && { opacity: 0.85 }, busy && { opacity: 0.5 }]}
            testID="activate-annual-btn"
          >
            {busy ? <ActivityIndicator color={colors.onBrandPrimary} /> : (
              <>
                <Ionicons name="checkmark-circle" size={18} color={colors.onBrandPrimary} />
                <Text style={styles.activateTxt}>ATIVAR ANUAL</Text>
              </>
            )}
          </Pressable>
        </View>

        {msg ? <Text style={styles.msg} testID="license-msg">{msg}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.dangerZone}>
          <Text style={styles.dangerTitle}>ZONA DE RISCO</Text>
          <Pressable
            onPress={revoke}
            disabled={busy}
            style={({ pressed }) => [styles.revokeBtn, pressed && { opacity: 0.85 }]}
            testID="revoke-license-btn"
          >
            <Ionicons name="trash" size={16} color={colors.error} />
            <Text style={styles.revokeTxt}>REVOGAR SUBSCRIÇÃO</Text>
          </Pressable>
          <Text style={styles.dangerHint}>Bloqueia imediatamente novas rondas até reativar.</Text>
        </View>

        <View style={styles.paymentCard}>
          <Text style={styles.section}>DADOS DE PAGAMENTO PÚBLICOS</Text>
          <Text style={styles.payLine}>MB Way: <Text style={styles.payVal}>910283930</Text></Text>
          <Text style={styles.payLine}>Email: <Text style={styles.payVal}>carlos.secur.operacional@hotmail.com</Text></Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headerTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  statusCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  statusDot: { width: 12, height: 12, borderRadius: 6 },
  statusLabel: { fontSize: fontSize.lg, fontWeight: "800", letterSpacing: 1 },
  statusSub: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  section: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginTop: spacing.md },
  hint: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, lineHeight: 18 },
  planCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.sm },
  planCardHighlight: { borderColor: colors.brand, borderWidth: 2 },
  bestBadge: { position: "absolute", top: -10, right: 16, backgroundColor: colors.brand, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm },
  bestBadgeTxt: { color: colors.onBrandPrimary, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  planHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  planName: { color: colors.onSurface, fontSize: 22, fontWeight: "900", letterSpacing: 2 },
  price: { color: colors.brand, fontSize: 28, fontWeight: "900" },
  planDesc: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm },
  activateBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.brand, paddingVertical: 14, borderRadius: radius.md, marginTop: spacing.xs },
  activateTxt: { color: colors.onBrandPrimary, fontWeight: "800", letterSpacing: 1 },
  msg: { color: colors.success, fontSize: fontSize.base, textAlign: "center", marginTop: spacing.sm },
  error: { color: colors.error, fontSize: fontSize.base, textAlign: "center" },
  dangerZone: { backgroundColor: "rgba(255,69,58,0.08)", borderRadius: radius.md, borderWidth: 1, borderColor: colors.error, padding: spacing.lg, gap: spacing.sm, marginTop: spacing.lg },
  dangerTitle: { color: colors.error, fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },
  revokeBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingVertical: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.error },
  revokeTxt: { color: colors.error, fontWeight: "800", letterSpacing: 1 },
  dangerHint: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, fontStyle: "italic" },
  paymentCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.xs, marginTop: spacing.md },
  payLine: { color: colors.onSurfaceSecondary, fontSize: fontSize.base },
  payVal: { color: colors.brand, fontWeight: "800" },
});
