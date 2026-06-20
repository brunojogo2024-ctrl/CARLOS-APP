import { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, TextInput, Pressable, KeyboardAvoidingView,
  Platform, ScrollView, ImageBackground, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";
import { session } from "@/src/session";
import { api } from "@/src/api";

export default function Onboarding() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [license, setLicense] = useState<any>(null);

  useEffect(() => {
    (async () => {
      try { setLicense(await api.getLicense()); } catch {}
    })();
  }, []);

  const canStart = firstName.trim() && lastName.trim() && employeeId.trim();

  async function startRound() {
    if (!canStart) {
      setErrorMsg("Preencha Nome, Apelido e Nº Mecanográfico");
      return;
    }
    setErrorMsg("");
    setLoading(true);
    // Re-check license before starting
    try {
      const lic = await api.getLicense();
      setLicense(lic);
      if (!lic.is_unlocked) {
        setLoading(false);
        router.push({ pathname: "/plano", params: { locked: "1" } });
        return;
      }
    } catch {}
    await session.save({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      employeeId: employeeId.trim(),
      clientName: clientName.trim(),
      clientContact: clientContact.trim(),
      startedAt: new Date().toISOString(),
      scans: [],
    });
    setLoading(false);
    router.push("/patrol");
  }

  return (
    <View style={styles.root} testID="onboarding-screen">
      <ImageBackground
        source={{ uri: "https://images.pexels.com/photos/29119504/pexels-photo-29119504.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940" }}
        style={styles.bg}
        resizeMode="cover"
      >
        <LinearGradient
          colors={["rgba(15,17,21,0.55)", "rgba(15,17,21,0.92)", "#0F1115"]}
          style={StyleSheet.absoluteFill}
        />
        <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
          >
            <ScrollView
              contentContainerStyle={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.header}>
                <View style={styles.logoRow}>
                  <Ionicons name="shield-checkmark" size={28} color={colors.brand} />
                  <Text style={styles.brandLabel}>RONDASEGURA</Text>
                </View>
                <Text style={styles.title}>Iniciar Turno de Ronda</Text>
                <Text style={styles.subtitle}>
                  Preencha os seus dados para começar a registar os pontos de ronda.
                </Text>
              </View>

              <View style={styles.form}>
                <Field
                  label="Primeiro Nome"
                  value={firstName}
                  onChange={setFirstName}
                  placeholder="ex: João"
                  testID="input-first-name"
                  autoCapitalize="words"
                />
                <Field
                  label="Último Nome"
                  value={lastName}
                  onChange={setLastName}
                  placeholder="ex: Silva"
                  testID="input-last-name"
                  autoCapitalize="words"
                />
                <Field
                  label="Nº Mecanográfico"
                  value={employeeId}
                  onChange={setEmployeeId}
                  placeholder="ex: 12345"
                  testID="input-employee-id"
                  keyboardType="default"
                />
                <View style={styles.divider} />
                <Text style={styles.sectionHint}>Dados do Cliente (opcional)</Text>
                <Field
                  label="Nome do Cliente"
                  value={clientName}
                  onChange={setClientName}
                  placeholder="ex: Fábrica ABC"
                  testID="input-client-name"
                />
                <Field
                  label="Contacto (WhatsApp / Email)"
                  value={clientContact}
                  onChange={setClientContact}
                  placeholder="9XX XXX XXX ou email"
                  testID="input-client-contact"
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
                {errorMsg ? <Text style={styles.errorMsg} testID="error-msg">{errorMsg}</Text> : null}
              </View>
            </ScrollView>

            <View style={styles.footer}>
              {license && !license.is_unlocked ? (
                <Pressable
                  onPress={() => router.push("/plano")}
                  style={styles.lockedBanner}
                  testID="locked-banner"
                >
                  <Ionicons name="lock-closed" size={16} color={colors.error} />
                  <Text style={styles.lockedTxt}>Subscrição expirada — toque para renovar</Text>
                </Pressable>
              ) : license?.status === "trial" ? (
                <Pressable
                  onPress={() => router.push("/plano")}
                  style={styles.trialBanner}
                  testID="trial-banner"
                >
                  <Ionicons name="time" size={16} color={colors.warning} />
                  <Text style={styles.trialTxt}>
                    Trial: {license.days_left} dia(s) restantes · Ver Plano
                  </Text>
                </Pressable>
              ) : null}
              <View style={styles.footerRow}>
                <Pressable
                  onPress={() => router.push("/plano")}
                  style={styles.adminBtn}
                  testID="open-plan-btn"
                >
                  <Ionicons name="card" size={16} color={colors.onSurfaceTertiary} />
                  <Text style={styles.adminTxt}>Plano</Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/admin/login")}
                  style={styles.adminBtn}
                  testID="open-admin-btn"
                >
                  <Ionicons name="lock-closed" size={16} color={colors.onSurfaceTertiary} />
                  <Text style={styles.adminTxt}>Área Admin</Text>
                </Pressable>
              </View>
              <Pressable
                onPress={startRound}
                disabled={!canStart || loading}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  (!canStart || loading) && { opacity: 0.5 },
                  pressed && { opacity: 0.85 },
                ]}
                testID="start-round-btn"
              >
                {loading ? (
                  <ActivityIndicator color={colors.onBrandPrimary} />
                ) : (
                  <>
                    <Text style={styles.primaryBtnTxt}>INICIAR RONDA</Text>
                    <Ionicons name="arrow-forward" size={20} color={colors.onBrandPrimary} />
                  </>
                )}
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

function Field({
  label, value, onChange, placeholder, testID, autoCapitalize = "none", keyboardType = "default",
}: any) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceTertiary}
        style={styles.input}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  bg: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.lg },
  header: { marginBottom: spacing.xl, marginTop: spacing.xl },
  logoRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.lg },
  brandLabel: { color: colors.brand, fontSize: 13, letterSpacing: 3, fontWeight: "700" },
  title: { color: colors.onSurface, fontSize: 34, fontWeight: "800", lineHeight: 38 },
  subtitle: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, marginTop: spacing.sm, lineHeight: 20 },
  form: { gap: spacing.md },
  field: { gap: spacing.sm },
  fieldLabel: { color: colors.onSurfaceSecondary, fontSize: fontSize.sm, fontWeight: "600", letterSpacing: 0.5, textTransform: "uppercase" },
  input: {
    backgroundColor: colors.surfaceSecondary,
    color: colors.onSurface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: fontSize.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.md },
  sectionHint: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, fontWeight: "600", marginBottom: spacing.xs, textTransform: "uppercase", letterSpacing: 1 },
  errorMsg: { color: colors.error, fontSize: fontSize.base, marginTop: spacing.sm, fontWeight: "600" },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md, gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface },
  primaryBtn: {
    backgroundColor: colors.brand,
    borderRadius: radius.md,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },
  primaryBtnTxt: { color: colors.onBrandPrimary, fontSize: 17, fontWeight: "800", letterSpacing: 1.5 },
  adminBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingVertical: spacing.sm },
  adminTxt: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, fontWeight: "600" },
  footerRow: { flexDirection: "row", gap: spacing.md },
  lockedBanner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.md, backgroundColor: "rgba(255,69,58,0.15)", borderRadius: radius.md, borderWidth: 1, borderColor: colors.error },
  lockedTxt: { color: colors.error, fontSize: fontSize.sm, fontWeight: "700" },
  trialBanner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.md, backgroundColor: "rgba(255,214,10,0.12)", borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning },
  trialTxt: { color: colors.warning, fontSize: fontSize.sm, fontWeight: "700" },
});
