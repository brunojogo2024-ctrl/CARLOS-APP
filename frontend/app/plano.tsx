import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Linking,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";
import { api } from "@/src/api";

export default function PlanScreen() {
  const { locked } = useLocalSearchParams<{ locked?: string }>();
  const [license, setLicense] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.getLicense();
      setLicense(data);
    } catch (e) {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const PHONE = "910283930";
  const EMAIL = "carlos.secur.operacional@hotmail.com";

  function openMBWay() {
    const msg = encodeURIComponent("Olá Carlos, quero subscrever o RondaSegura. Pagamento via MB Way em curso para 910283930. Obrigado.");
    Linking.openURL(`https://wa.me/351${PHONE}?text=${msg}`).catch(() => {});
  }
  function openEmail(plan: string, price: number) {
    const subject = encodeURIComponent(`Subscrição RondaSegura - Plano ${plan} (${price}€)`);
    const body = encodeURIComponent(
      `Olá Carlos,\n\nQuero subscrever o plano ${plan} (${price}€) do RondaSegura.\n\nForma de pagamento: MB Way 910283930.\n\nObrigado.`
    );
    Linking.openURL(`mailto:${EMAIL}?subject=${subject}&body=${body}`).catch(() => {});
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
  const activeUntil = license?.active_until ? new Date(license.active_until).toLocaleDateString("pt-PT") : null;
  const trialEnds = license?.trial_ends ? new Date(license.trial_ends).toLocaleDateString("pt-PT") : null;

  const statusColor =
    status === "active" ? colors.success :
    status === "trial" ? colors.warning : colors.error;
  const statusLabel =
    status === "active" ? "PLANO ATIVO" :
    status === "trial" ? "PERÍODO EXPERIMENTAL" : "PLANO EXPIRADO";

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]} testID="plan-screen">
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} testID="plan-back-btn">
          <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>Plano / Subscrição</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl tintColor={colors.brand} refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        {locked === "1" ? (
          <View style={styles.lockBanner}>
            <Ionicons name="lock-closed" size={20} color={colors.error} />
            <Text style={styles.lockTxt}>
              Subscrição expirada. Renove o plano para continuar a registar rondas.
            </Text>
          </View>
        ) : null}

        {/* Status card */}
        <View style={styles.statusCard}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.statusLabel, { color: statusColor }]}>{statusLabel}</Text>
            {status === "active" && activeUntil ? (
              <Text style={styles.statusSub}>
                Plano {license?.plan === "annual" ? "Anual" : "Mensal"} ativo até {activeUntil} · {daysLeft} dias restantes
              </Text>
            ) : null}
            {status === "trial" && trialEnds ? (
              <Text style={styles.statusSub}>
                Trial até {trialEnds} · {daysLeft} dias restantes
              </Text>
            ) : null}
            {status === "expired" ? (
              <Text style={styles.statusSub}>
                Renove abaixo para reativar a app.
              </Text>
            ) : null}
          </View>
        </View>

        {/* Plans */}
        <Text style={styles.section}>ESCOLHA O SEU PLANO</Text>

        <View style={styles.planCard}>
          <View style={styles.planHead}>
            <View>
              <Text style={styles.planName}>MENSAL</Text>
              <Text style={styles.planSub}>Pagamento todos os meses</Text>
            </View>
            <View style={styles.priceWrap}>
              <Text style={styles.priceVal}>50</Text>
              <Text style={styles.priceCur}>€</Text>
            </View>
          </View>
          <View style={styles.featList}>
            <Feature txt="Rondas ilimitadas" />
            <Feature txt="QR codes ilimitados" />
            <Feature txt="Histórico completo" />
            <Feature txt="Suporte via email" />
          </View>
          <View style={styles.btnRow}>
            <Pressable onPress={openMBWay} style={[styles.btn, styles.btnPrimary]} testID="mbway-monthly-btn">
              <Ionicons name="phone-portrait" size={18} color={colors.onBrandPrimary} />
              <Text style={styles.btnPrimaryTxt}>MB WAY</Text>
            </Pressable>
            <Pressable onPress={() => openEmail("Mensal", 50)} style={[styles.btn, styles.btnSecondary]} testID="email-monthly-btn">
              <Ionicons name="mail" size={18} color={colors.onSurface} />
              <Text style={styles.btnSecondaryTxt}>EMAIL</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.planCard, styles.planCardHighlight]}>
          <View style={styles.bestBadge}><Text style={styles.bestBadgeTxt}>POUPA 150€</Text></View>
          <View style={styles.planHead}>
            <View>
              <Text style={styles.planName}>ANUAL</Text>
              <Text style={styles.planSub}>Equivalente a 37,50€/mês</Text>
            </View>
            <View style={styles.priceWrap}>
              <Text style={styles.priceVal}>450</Text>
              <Text style={styles.priceCur}>€</Text>
            </View>
          </View>
          <View style={styles.featList}>
            <Feature txt="Tudo do plano Mensal" />
            <Feature txt="3 meses gratuitos" />
            <Feature txt="Prioridade no suporte" />
            <Feature txt="Pagamento único anual" />
          </View>
          <View style={styles.btnRow}>
            <Pressable onPress={openMBWay} style={[styles.btn, styles.btnPrimary]} testID="mbway-annual-btn">
              <Ionicons name="phone-portrait" size={18} color={colors.onBrandPrimary} />
              <Text style={styles.btnPrimaryTxt}>MB WAY</Text>
            </Pressable>
            <Pressable onPress={() => openEmail("Anual", 450)} style={[styles.btn, styles.btnSecondary]} testID="email-annual-btn">
              <Ionicons name="mail" size={18} color={colors.onSurface} />
              <Text style={styles.btnSecondaryTxt}>EMAIL</Text>
            </Pressable>
          </View>
        </View>

        {/* Contacto */}
        <Text style={styles.section}>FORMAS DE PAGAMENTO</Text>
        <View style={styles.contactCard}>
          <View style={styles.contactRow}>
            <Ionicons name="phone-portrait" size={22} color={colors.brand} />
            <View style={{ flex: 1 }}>
              <Text style={styles.contactK}>MB Way</Text>
              <Text style={styles.contactV} testID="mbway-number">{PHONE}</Text>
            </View>
          </View>
          <View style={styles.contactRow}>
            <Ionicons name="mail" size={22} color={colors.brand} />
            <View style={{ flex: 1 }}>
              <Text style={styles.contactK}>Email</Text>
              <Text style={styles.contactV} numberOfLines={1} testID="contact-email">{EMAIL}</Text>
            </View>
          </View>
          <Text style={styles.contactHint}>
            Após o pagamento, o administrador ativa o seu plano de imediato.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Feature({ txt }: { txt: string }) {
  return (
    <View style={styles.featRow}>
      <Ionicons name="checkmark-circle" size={16} color={colors.success} />
      <Text style={styles.featTxt}>{txt}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headerTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  lockBanner: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, backgroundColor: "rgba(255,69,58,0.15)", borderRadius: radius.md, borderWidth: 1, borderColor: colors.error },
  lockTxt: { color: colors.onSurface, fontSize: fontSize.base, flex: 1, lineHeight: 20 },
  statusCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  statusDot: { width: 12, height: 12, borderRadius: 6 },
  statusLabel: { fontSize: fontSize.lg, fontWeight: "800", letterSpacing: 1 },
  statusSub: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 4 },
  section: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginTop: spacing.md },
  planCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.md },
  planCardHighlight: { borderColor: colors.brand, borderWidth: 2 },
  bestBadge: { position: "absolute", top: -10, right: 16, backgroundColor: colors.brand, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm },
  bestBadgeTxt: { color: colors.onBrandPrimary, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  planHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  planName: { color: colors.onSurface, fontSize: 22, fontWeight: "900", letterSpacing: 2 },
  planSub: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  priceWrap: { flexDirection: "row", alignItems: "flex-start" },
  priceVal: { color: colors.brand, fontSize: 44, fontWeight: "900", letterSpacing: 1 },
  priceCur: { color: colors.brand, fontSize: 18, fontWeight: "800", marginTop: 8, marginLeft: 2 },
  featList: { gap: spacing.sm },
  featRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  featTxt: { color: colors.onSurfaceSecondary, fontSize: fontSize.base },
  btnRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  btn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingVertical: 14, borderRadius: radius.md },
  btnPrimary: { backgroundColor: colors.brand },
  btnPrimaryTxt: { color: colors.onBrandPrimary, fontWeight: "800", letterSpacing: 1 },
  btnSecondary: { backgroundColor: colors.surfaceTertiary, borderWidth: 1, borderColor: colors.borderStrong },
  btnSecondaryTxt: { color: colors.onSurface, fontWeight: "800", letterSpacing: 1 },
  contactCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.md },
  contactRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  contactK: { color: colors.onSurfaceTertiary, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  contactV: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700", marginTop: 2 },
  contactHint: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, fontStyle: "italic", marginTop: spacing.xs },
});
