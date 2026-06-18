import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, TextInput,
  Modal, KeyboardAvoidingView, Platform, ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";
import { api } from "@/src/api";

type CP = { id: string; code: string; name: string; description?: string; client?: string };

export default function AdminCheckpoints() {
  const [list, setList] = useState<CP[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<CP | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<{ code: string; name: string; description: string; client: string }>({ code: "", name: "", description: "", client: "" });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await api.listCheckpoints();
      setList(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  function openCreate() {
    setDraft({ code: "", name: "", description: "", client: "" });
    setFormError("");
    setCreating(true);
  }
  function openEdit(cp: CP) {
    setDraft({ code: cp.code, name: cp.name, description: cp.description || "", client: cp.client || "" });
    setFormError("");
    setEditing(cp);
  }
  function closeForm() {
    setCreating(false);
    setEditing(null);
  }

  async function submitForm() {
    setFormError("");
    if (!draft.code.trim() || !draft.name.trim()) {
      setFormError("Código e nome são obrigatórios");
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await api.updateCheckpoint(editing.id, draft);
      } else {
        await api.createCheckpoint(draft);
      }
      closeForm();
      await load();
    } catch (e: any) {
      setFormError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeCp(id: string) {
    try {
      await api.deleteCheckpoint(id);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]} testID="admin-checkpoints-screen">
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>Pontos de Ronda</Text>
        <Pressable onPress={openCreate} hitSlop={12} testID="add-checkpoint-btn">
          <Ionicons name="add-circle" size={28} color={colors.brand} />
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.brand} size="large" style={{ marginTop: 60 }} />
      ) : error ? (
        <View style={styles.center}><Text style={styles.error}>{error}</Text></View>
      ) : list.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="qr-code-outline" size={56} color={colors.onSurfaceTertiary} />
          <Text style={styles.emptyTxt}>Nenhum ponto criado.</Text>
          <Pressable onPress={openCreate} style={styles.primaryBtn}>
            <Text style={styles.primaryTxt}>CRIAR PRIMEIRO PONTO</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(it) => it.id}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderItem={({ item }) => (
            <View style={styles.row} testID={`cp-row-${item.code}`}>
              <View style={styles.rowIcon}>
                <Ionicons name="qr-code" size={22} color={colors.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowName}>{item.name}</Text>
                <Text style={styles.rowCode}>{item.code}</Text>
                {item.description ? <Text style={styles.rowDesc}>{item.description}</Text> : null}
                {item.client ? <Text style={styles.rowDesc}>Cliente: {item.client}</Text> : null}
              </View>
              <Pressable onPress={() => openEdit(item)} style={styles.actionBtn} testID={`edit-cp-${item.code}`}>
                <Ionicons name="create-outline" size={20} color={colors.onSurface} />
              </Pressable>
              <Pressable onPress={() => removeCp(item.id)} style={styles.actionBtn} testID={`delete-cp-${item.code}`}>
                <Ionicons name="trash-outline" size={20} color={colors.error} />
              </Pressable>
            </View>
          )}
        />
      )}

      <Modal visible={creating || !!editing} animationType="slide" transparent={false} onRequestClose={closeForm}>
        <SafeAreaView style={styles.root} edges={["top", "bottom"]} testID="cp-form-modal">
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
            <View style={styles.header}>
              <Pressable onPress={closeForm} hitSlop={12}>
                <Ionicons name="close" size={26} color={colors.onSurface} />
              </Pressable>
              <Text style={styles.headerTitle}>{editing ? "Editar Ponto" : "Novo Ponto"}</Text>
              <View style={{ width: 26 }} />
            </View>
            <ScrollView contentContainerStyle={styles.formScroll} keyboardShouldPersistTaps="handled">
              <FormField label="Código QR" value={draft.code} onChange={(v) => setDraft({ ...draft, code: v })} placeholder="ex: RONDA-PT05" testID="cp-code-input" />
              <FormField label="Nome do Ponto" value={draft.name} onChange={(v) => setDraft({ ...draft, name: v })} placeholder="ex: Portão Sul" testID="cp-name-input" />
              <FormField label="Descrição" value={draft.description} onChange={(v) => setDraft({ ...draft, description: v })} placeholder="ex: Zona próxima da entrada" testID="cp-description-input" multiline />
              <FormField label="Cliente" value={draft.client} onChange={(v) => setDraft({ ...draft, client: v })} placeholder="ex: Fábrica ABC" testID="cp-client-input" />
              {formError ? <Text style={styles.error}>{formError}</Text> : null}
              <Pressable
                onPress={submitForm}
                disabled={busy}
                style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }, busy && { opacity: 0.6 }]}
                testID="cp-submit-btn"
              >
                {busy ? <ActivityIndicator color={colors.onBrandPrimary} /> : <Text style={styles.primaryTxt}>{editing ? "GUARDAR" : "CRIAR PONTO"}</Text>}
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function FormField({ label, value, onChange, placeholder, multiline, testID }: any) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={styles.lbl}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceTertiary}
        style={[styles.input, multiline && { minHeight: 80, textAlignVertical: "top" }]}
        multiline={multiline}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headerTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.md },
  error: { color: colors.error, fontSize: fontSize.base },
  emptyTxt: { color: colors.onSurface, fontSize: fontSize.lg, marginTop: spacing.md, fontWeight: "700", textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  divider: { height: 1, backgroundColor: colors.divider, marginHorizontal: spacing.lg },
  rowIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center" },
  rowName: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  rowCode: { color: colors.brand, fontSize: fontSize.sm, marginTop: 2, fontWeight: "700" },
  rowDesc: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  actionBtn: { width: 36, height: 36, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  formScroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  lbl: { color: colors.onSurfaceSecondary, fontSize: 11, fontWeight: "700", letterSpacing: 1.5 },
  input: { backgroundColor: colors.surfaceSecondary, color: colors.onSurface, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, fontSize: fontSize.base, borderWidth: 1, borderColor: colors.border },
  primaryBtn: { backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 16, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  primaryTxt: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: "800", letterSpacing: 1 },
});
