import { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, TextInput, Pressable, KeyboardAvoidingView, Platform,
  ScrollView, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";
import { api, tokenStorage } from "@/src/api";

export default function AdminLogin() {
  const [email, setEmail] = useState("admin@ronda.pt");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    (async () => {
      const t = await tokenStorage.get();
      if (t) {
        try {
          await api.me();
          router.replace("/admin/dashboard");
        } catch {
          await tokenStorage.clear();
        }
      }
    })();
  }, []);

  async function doLogin() {
    setErrorMsg("");
    if (!email.trim() || !password) {
      setErrorMsg("Preencha email e palavra-passe");
      return;
    }
    setLoading(true);
    try {
      const res = await api.login(email.trim().toLowerCase(), password);
      await tokenStorage.set(res.access_token);
      router.replace("/admin/dashboard");
    } catch (e: any) {
      setErrorMsg(e.message || "Erro no login");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]} testID="admin-login-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.replace("/")} hitSlop={12} testID="back-from-admin-btn">
            <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.headerTitle}>Área Admin</Text>
          <View style={{ width: 26 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.iconWrap}>
            <Ionicons name="shield-checkmark" size={56} color={colors.brand} />
          </View>
          <Text style={styles.title}>Entrar como Administrador</Text>
          <Text style={styles.subtitle}>Acesso ao histórico e gestão de rondas</Text>

          <View style={styles.field}>
            <Text style={styles.label}>EMAIL</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="admin@ronda.pt"
              placeholderTextColor={colors.onSurfaceTertiary}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
              testID="admin-email-input"
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>PALAVRA-PASSE</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Admin@2026"
              placeholderTextColor={colors.onSurfaceTertiary}
              secureTextEntry
              style={styles.input}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={doLogin}
              testID="admin-password-input"
            />
            <Text style={styles.hint}>Por defeito: Admin@2026 (pode alterar no servidor)</Text>
          </View>

          {errorMsg ? <Text style={styles.error} testID="admin-login-error">{errorMsg}</Text> : null}

          <Pressable
            onPress={doLogin}
            disabled={loading}
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }, loading && { opacity: 0.6 }]}
            testID="admin-login-btn"
          >
            {loading ? <ActivityIndicator color={colors.onBrandPrimary} /> : <Text style={styles.primaryTxt}>ENTRAR</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headerTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingTop: spacing.xxl },
  iconWrap: { alignItems: "center", marginBottom: spacing.md },
  title: { color: colors.onSurface, fontSize: 26, fontWeight: "800", textAlign: "center" },
  subtitle: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, textAlign: "center", marginBottom: spacing.lg },
  field: { gap: spacing.sm },
  label: { color: colors.onSurfaceSecondary, fontSize: 11, fontWeight: "700", letterSpacing: 1.5 },
  input: { backgroundColor: colors.surfaceSecondary, color: colors.onSurface, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, fontSize: fontSize.lg, borderWidth: 1, borderColor: colors.border },
  error: { color: colors.error, fontSize: fontSize.base, marginTop: spacing.xs },
  primaryBtn: { backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 18, alignItems: "center", justifyContent: "center", marginTop: spacing.lg },
  primaryTxt: { color: colors.onBrandPrimary, fontSize: 16, fontWeight: "800", letterSpacing: 1.5 },
  hint: { color: colors.onSurfaceTertiary, fontSize: 11, fontStyle: "italic", marginTop: 2 },
});
