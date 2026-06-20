import { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, TextInput, Pressable, ScrollView, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";
import { session } from "@/src/session";
import { api } from "@/src/api";

export default function Validate() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [now] = useState(() => new Date());
  const [coords, setCoords] = useState<{ lat?: number; lon?: number; status: "idle" | "loading" | "ok" | "denied" | "error" }>({ status: "loading" });
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | undefined>();
  const [checkpoint, setCheckpoint] = useState<{ id: string; name: string; client?: string } | null>(null);
  const [cpLoading, setCpLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    (async () => {
      // Load existing scan data if user is revisiting an already-validated point
      try {
        const s = await session.load();
        const existing = s?.scans.find((x) => x.qr_code === code);
        if (existing) {
          if (existing.note) setNote(existing.note);
          if (existing.photo_base64) setPhoto(existing.photo_base64);
          if (existing.latitude && existing.longitude) {
            setCoords({ status: "ok", lat: existing.latitude, lon: existing.longitude });
          }
        }
      } catch {}
      // Get GPS (only if we didn't already restore from existing scan)
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== "granted") {
          setCoords((c) => c.status === "loading" ? { status: "denied" } : c);
        } else {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
          setCoords((c) => c.status === "ok" ? c : { status: "ok", lat: loc.coords.latitude, lon: loc.coords.longitude });
        }
      } catch {
        setCoords((c) => c.status === "loading" ? { status: "error" } : c);
      }
      // Lookup checkpoint
      try {
        const list = await api.listCheckpoints();
        const found = list.find((c: any) => c.code === code);
        if (found) setCheckpoint({ id: found.id, name: found.name, client: found.client });
      } catch {
        // ignore - still allow scan
      } finally {
        setCpLoading(false);
      }
    })();
  }, [code]);

  async function pickPhoto(fromCamera: boolean) {
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (perm.status !== "granted") {
          setErrorMsg("Permissão da câmara recusada");
          return;
        }
        const res = await ImagePicker.launchCameraAsync({
          mediaTypes: "images" as any,
          quality: 0.5,
          base64: true,
        });
        if (!res.canceled && res.assets[0]?.base64) {
          setPhoto(`data:image/jpeg;base64,${res.assets[0].base64}`);
        }
      } else {
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: "images" as any,
          quality: 0.5,
          base64: true,
        });
        if (!res.canceled && res.assets[0]?.base64) {
          setPhoto(`data:image/jpeg;base64,${res.assets[0].base64}`);
        }
      }
    } catch (e: any) {
      setErrorMsg(e.message || "Erro a obter foto");
    }
  }

  async function validate() {
    const s = await session.load();
    if (!s) { router.replace("/"); return; }
    setSaving(true);
    const scan = {
      qr_code: code as string,
      checkpoint_id: checkpoint?.id,
      checkpoint_name: checkpoint?.name,
      scanned_at: now.toISOString(),
      latitude: coords.lat,
      longitude: coords.lon,
      address: coords.address || "",
      note: note.trim(),
      photo_base64: photo,
    };
    // Replace any previous scan for same QR (re-scan overrides)
    const others = s.scans.filter((x) => x.qr_code !== scan.qr_code);
    s.scans = [...others, scan];
    await session.save(s);
    setSaving(false);
    router.replace("/patrol");
  }

  const timeStr = now.toLocaleTimeString("pt-PT");
  const dateStr = now.toLocaleDateString("pt-PT");

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]} testID="validate-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.replace("/patrol")} hitSlop={12} testID="validate-back-btn">
            <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.headerTitle}>Validar Ponto</Text>
          <View style={{ width: 26 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* QR header card */}
          <View style={styles.qrCard}>
            <Ionicons name="qr-code" size={32} color={colors.brand} />
            <View style={{ flex: 1 }}>
              <Text style={styles.qrLabel}>CÓDIGO LIDO</Text>
              <Text style={styles.qrCode} testID="scanned-code">{code}</Text>
              {cpLoading ? (
                <ActivityIndicator color={colors.brand} size="small" style={{ marginTop: 4, alignSelf: "flex-start" }} />
              ) : checkpoint ? (
                <Text style={styles.cpName}>{checkpoint.name}{checkpoint.client ? ` · ${checkpoint.client}` : ""}</Text>
              ) : (
                <Text style={[styles.cpName, { color: colors.warning }]}>QR não registado no sistema</Text>
              )}
            </View>
          </View>

          {/* Metrics */}
          <View style={styles.metricBlock}>
            <View style={styles.metricRow}>
              <Ionicons name="time-outline" size={20} color={colors.brand} />
              <Text style={styles.metricK}>HORA</Text>
              <Text style={styles.metricV}>{timeStr}</Text>
            </View>
            <View style={styles.metricRow}>
              <Ionicons name="calendar-outline" size={20} color={colors.brand} />
              <Text style={styles.metricK}>DATA</Text>
              <Text style={styles.metricV}>{dateStr}</Text>
            </View>
            <View style={styles.metricRow}>
              <Ionicons name="location-outline" size={20} color={colors.brand} />
              <Text style={styles.metricK}>GPS</Text>
              <View style={{ flex: 1 }}>
                {coords.status === "loading" && <Text style={styles.metricV}>A obter...</Text>}
                {coords.status === "ok" && (
                  <>
                    {coords.address ? (
                      <Text style={styles.metricVAddress} testID="gps-address" numberOfLines={3}>{coords.address}</Text>
                    ) : null}
                    <Text style={[styles.metricV, coords.address && styles.metricVSmall]} testID="gps-value">
                      {coords.lat?.toFixed(5)}, {coords.lon?.toFixed(5)}
                    </Text>
                  </>
                )}
                {coords.status === "denied" && <Text style={styles.metricV}>Permissão negada</Text>}
                {coords.status === "error" && <Text style={styles.metricV}>Sem sinal</Text>}
              </View>
            </View>
          </View>

          {/* Photo */}
          <Text style={styles.sectionLabel}>FOTO (OPCIONAL)</Text>
          {photo ? (
            <View style={styles.photoBox}>
              <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" />
              <Pressable onPress={() => setPhoto(undefined)} style={styles.removePhoto} testID="remove-photo-btn">
                <Ionicons name="trash" size={18} color={colors.error} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.photoActions}>
              <Pressable style={styles.photoBtn} onPress={() => pickPhoto(true)} testID="take-photo-btn">
                <Ionicons name="camera" size={20} color={colors.onSurface} />
                <Text style={styles.photoBtnTxt}>Câmara</Text>
              </Pressable>
              <Pressable style={styles.photoBtn} onPress={() => pickPhoto(false)} testID="pick-photo-btn">
                <Ionicons name="images" size={20} color={colors.onSurface} />
                <Text style={styles.photoBtnTxt}>Galeria</Text>
              </Pressable>
            </View>
          )}

          {/* Note */}
          <Text style={styles.sectionLabel}>NOTA (OPCIONAL)</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Observações sobre este ponto..."
            placeholderTextColor={colors.onSurfaceTertiary}
            multiline
            numberOfLines={4}
            style={styles.noteInput}
            testID="note-input"
          />
          {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
            onPress={validate}
            disabled={saving}
            testID="validate-btn"
          >
            {saving ? <ActivityIndicator color={colors.onBrandPrimary} /> : (
              <>
                <Ionicons name="checkmark-circle" size={22} color={colors.onBrandPrimary} />
                <Text style={styles.primaryTxt}>VALIDAR PONTO</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headerTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.lg },
  qrCard: { flexDirection: "row", gap: spacing.md, alignItems: "center", backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  qrLabel: { color: colors.onSurfaceTertiary, fontSize: 10, fontWeight: "700", letterSpacing: 1.5 },
  qrCode: { color: colors.brand, fontSize: 18, fontWeight: "800", marginTop: 2 },
  cpName: { color: colors.onSurface, fontSize: fontSize.base, marginTop: spacing.xs },
  metricBlock: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  metricRow: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.md, paddingHorizontal: spacing.lg, gap: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  metricK: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "700", letterSpacing: 1.5, width: 60 },
  metricV: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700", textAlign: "right" },
  metricVAddress: { color: colors.onSurface, fontSize: fontSize.base, fontWeight: "700", textAlign: "right", lineHeight: 18 },
  metricVSmall: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2, fontWeight: "500" },
  sectionLabel: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "700", letterSpacing: 1.5 },
  photoActions: { flexDirection: "row", gap: spacing.md },
  photoBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.surfaceTertiary, paddingVertical: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong },
  photoBtnTxt: { color: colors.onSurface, fontWeight: "700" },
  photoBox: { position: "relative" },
  photo: { width: "100%", height: 200, borderRadius: radius.md, backgroundColor: colors.surfaceTertiary },
  removePhoto: { position: "absolute", top: 8, right: 8, backgroundColor: "rgba(0,0,0,0.6)", padding: 8, borderRadius: radius.pill },
  noteInput: { backgroundColor: colors.surfaceSecondary, color: colors.onSurface, borderRadius: radius.md, padding: spacing.lg, fontSize: fontSize.base, borderWidth: 1, borderColor: colors.border, minHeight: 100, textAlignVertical: "top" },
  error: { color: colors.error, fontSize: fontSize.base },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.lg, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface },
  primaryBtn: { backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 18, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: spacing.sm },
  primaryTxt: { color: colors.onBrandPrimary, fontSize: 16, fontWeight: "800", letterSpacing: 1 },
});
