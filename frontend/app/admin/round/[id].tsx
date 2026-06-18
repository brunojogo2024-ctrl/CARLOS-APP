import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, TextInput, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";
import { api } from "@/src/api";

export default function AdminRoundDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [round, setRound] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await api.getRound(id);
      setRound(r);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  function updateScanField(idx: number, field: string, value: any) {
    setRound((r: any) => {
      const scans = [...r.scans];
      scans[idx] = { ...scans[idx], [field]: value };
      return { ...r, scans };
    });
  }

  function removeScan(idx: number) {
    setRound((r: any) => ({ ...r, scans: r.scans.filter((_: any, i: number) => i !== idx) }));
  }

  async function save() {
    setSaving(true); setError(""); setSuccess("");
    try {
      await api.updateRound(id, {
        guard_first_name: round.guard_first_name,
        guard_last_name: round.guard_last_name,
        guard_employee_id: round.guard_employee_id,
        client_name: round.client_name,
        client_contact: round.client_contact,
        scans: round.scans,
        status: "edited",
      });
      setSuccess("Alterações guardadas.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteRound() {
    setSaving(true);
    try {
      await api.deleteRound(id);
      router.replace("/admin/dashboard");
    } catch (e: any) {
      setError(e.message);
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.root}>
        <ActivityIndicator color={colors.brand} size="large" style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  if (!round) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center}>
          <Text style={styles.error}>{error || "Ronda não encontrada"}</Text>
          <Pressable onPress={() => router.back()} style={styles.smallBtn}>
            <Text style={styles.smallBtnTxt}>Voltar</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]} testID="admin-round-detail">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12} testID="round-back-btn">
            <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.headerTitle}>Detalhe da Ronda</Text>
          <Pressable onPress={deleteRound} hitSlop={12} testID="delete-round-btn">
            <Ionicons name="trash" size={22} color={colors.error} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.section}>SEGURANÇA</Text>
          <View style={styles.card}>
            <Editable label="Primeiro Nome" value={round.guard_first_name}
              onChange={(v) => setRound({ ...round, guard_first_name: v })} testID="edit-first-name" />
            <Editable label="Último Nome" value={round.guard_last_name}
              onChange={(v) => setRound({ ...round, guard_last_name: v })} testID="edit-last-name" />
            <Editable label="Nº Mecanográfico" value={round.guard_employee_id}
              onChange={(v) => setRound({ ...round, guard_employee_id: v })} testID="edit-employee-id" last />
          </View>

          <Text style={styles.section}>CLIENTE</Text>
          <View style={styles.card}>
            <Editable label="Nome" value={round.client_name || ""}
              onChange={(v) => setRound({ ...round, client_name: v })} testID="edit-client-name" />
            <Editable label="Contacto" value={round.client_contact || ""}
              onChange={(v) => setRound({ ...round, client_contact: v })} testID="edit-client-contact" last />
          </View>

          <Text style={styles.section}>DATAS</Text>
          <View style={styles.card}>
            <ReadRow k="Início" v={new Date(round.started_at).toLocaleString("pt-PT")} />
            <ReadRow k="Fim" v={round.finished_at ? new Date(round.finished_at).toLocaleString("pt-PT") : "—"} last />
          </View>

          <Text style={styles.section}>PONTOS ({round.scans?.length || 0})</Text>
          {(round.scans || []).map((s: any, idx: number) => (
            <View key={idx} style={styles.scanCard} testID={`edit-scan-${idx}`}>
              <View style={styles.scanHead}>
                <Text style={styles.scanTitle}>{idx + 1}. {s.checkpoint_name || s.qr_code}</Text>
                <Pressable onPress={() => removeScan(idx)} hitSlop={10} testID={`remove-scan-${idx}`}>
                  <Ionicons name="close-circle" size={22} color={colors.error} />
                </Pressable>
              </View>
              <ReadRow k="QR" v={s.qr_code} />
              <ReadRow k="Hora" v={new Date(s.scanned_at).toLocaleString("pt-PT")} />
              {s.latitude ? (
                <ReadRow k="GPS" v={`${s.latitude.toFixed(5)}, ${s.longitude?.toFixed(5)}`} />
              ) : null}
              <View style={styles.noteEdit}>
                <Text style={styles.lbl}>Nota</Text>
                <TextInput
                  value={s.note || ""}
                  onChangeText={(t) => updateScanField(idx, "note", t)}
                  multiline
                  style={styles.noteInput}
                  placeholder="—"
                  placeholderTextColor={colors.onSurfaceTertiary}
                  testID={`edit-note-${idx}`}
                />
              </View>
              {s.photo_base64 ? (
                <Image source={{ uri: s.photo_base64 }} style={styles.scanPhoto} contentFit="cover" />
              ) : null}
            </View>
          ))}

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {success ? <Text style={styles.success}>{success}</Text> : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={save}
            disabled={saving}
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }, saving && { opacity: 0.6 }]}
            testID="save-round-btn"
          >
            {saving ? <ActivityIndicator color={colors.onBrandPrimary} /> : (
              <>
                <Ionicons name="save" size={20} color={colors.onBrandPrimary} />
                <Text style={styles.primaryTxt}>GUARDAR ALTERAÇÕES</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Editable({ label, value, onChange, last, testID }: any) {
  return (
    <View style={[styles.editRow, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.lbl}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} style={styles.editInput} placeholderTextColor={colors.onSurfaceTertiary} testID={testID} />
    </View>
  );
}
function ReadRow({ k, v, last }: { k: string; v: string; last?: boolean }) {
  return (
    <View style={[styles.editRow, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.lbl}>{k}</Text>
      <Text style={styles.readVal} numberOfLines={1}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headerTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  section: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginTop: spacing.md },
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  editRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  lbl: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "700", letterSpacing: 1, marginBottom: 4 },
  editInput: { color: colors.onSurface, fontSize: fontSize.base, fontWeight: "600", paddingVertical: 2 },
  readVal: { color: colors.onSurface, fontSize: fontSize.base, fontWeight: "600" },
  scanCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: 4 },
  scanHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider, marginBottom: spacing.sm },
  scanTitle: { color: colors.onSurface, fontSize: fontSize.base, fontWeight: "700" },
  noteEdit: { paddingTop: spacing.sm },
  noteInput: { color: colors.onSurface, fontSize: fontSize.base, backgroundColor: colors.surfaceTertiary, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 60, textAlignVertical: "top" },
  scanPhoto: { marginTop: spacing.sm, width: "100%", height: 180, borderRadius: radius.md, backgroundColor: colors.surfaceTertiary },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.lg, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface },
  primaryBtn: { backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 16, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: spacing.sm },
  primaryTxt: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: "800", letterSpacing: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.md },
  error: { color: colors.error, fontSize: fontSize.base, textAlign: "center" },
  success: { color: colors.success, fontSize: fontSize.base, textAlign: "center" },
  smallBtn: { backgroundColor: colors.surfaceTertiary, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md },
  smallBtnTxt: { color: colors.onSurface, fontWeight: "700" },
});
