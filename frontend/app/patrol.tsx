import { useCallback, useEffect, useState } from "react";
import {
  View, Text, StyleSheet, Pressable, FlatList, ActivityIndicator, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";
import { session, type GuardSession } from "@/src/session";
import { api } from "@/src/api";

type CP = { id: string; code: string; name: string; description?: string; client?: string };

export default function Patrol() {
  const [sess, setSess] = useState<GuardSession | null>(null);
  const [checkpoints, setCheckpoints] = useState<CP[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState("00:00");

  const loadAll = useCallback(async () => {
    try {
      setError("");
      const s = await session.load();
      setSess(s);
      const list = await api.listCheckpoints();
      setCheckpoints(list);
    } catch (e: any) {
      setError(e.message || "Erro ao carregar dados");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadAll(); }, [loadAll]));

  // Elapsed timer
  useEffect(() => {
    if (!sess) return;
    const start = new Date(sess.startedAt).getTime();
    const tick = () => {
      const ms = Date.now() - start;
      const mins = Math.floor(ms / 60000);
      const secs = Math.floor((ms % 60000) / 1000);
      setElapsed(`${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`);
    };
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, [sess]);

  const scannedCodes = new Set((sess?.scans || []).map((s) => s.qr_code));
  const validatedCount = sess?.scans.length || 0;
  const totalCount = checkpoints.length;

  function endRound() {
    router.push("/report");
  }

  async function cancelRound() {
    await session.clear();
    router.replace("/");
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.root}>
        <ActivityIndicator color={colors.brand} size="large" style={{ marginTop: 80 }} />
      </SafeAreaView>
    );
  }

  if (!sess) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center}>
          <Text style={styles.errorTxt}>Sem sessão ativa</Text>
          <Pressable onPress={() => router.replace("/")} style={styles.smallBtn}>
            <Text style={styles.smallBtnTxt}>Voltar</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]} testID="patrol-screen">
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.guardName} numberOfLines={1}>
            {sess.firstName} {sess.lastName}
          </Text>
          <Text style={styles.guardId}>Nº {sess.employeeId}{sess.clientName ? ` · ${sess.clientName}` : ""}</Text>
        </View>
        <Pressable onPress={cancelRound} hitSlop={12} testID="cancel-round-btn">
          <Ionicons name="close-circle" size={26} color={colors.onSurfaceTertiary} />
        </Pressable>
      </View>

      {/* Metrics */}
      <View style={styles.metrics}>
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>TEMPO</Text>
          <Text style={styles.metricValue} testID="elapsed-timer">{elapsed}</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>VALIDADOS</Text>
          <Text style={styles.metricValue} testID="validated-count">{validatedCount}/{totalCount}</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>PENDENTES</Text>
          <Text style={[styles.metricValue, { color: colors.warning }]}>{Math.max(0, totalCount - validatedCount)}</Text>
        </View>
      </View>

      {/* List */}
      {error ? (
        <View style={styles.center}>
          <Text style={styles.errorTxt}>{error}</Text>
          <Pressable onPress={loadAll} style={styles.smallBtn}>
            <Text style={styles.smallBtnTxt}>Tentar novamente</Text>
          </Pressable>
        </View>
      ) : checkpoints.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="clipboard-outline" size={56} color={colors.onSurfaceTertiary} />
          <Text style={styles.emptyTxt}>Nenhum ponto de ronda configurado.</Text>
          <Text style={styles.emptySub}>Peça ao administrador para criar pontos.</Text>
        </View>
      ) : (
        <FlatList
          data={checkpoints}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ paddingBottom: 110 }}
          refreshControl={<RefreshControl tintColor={colors.brand} refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} />}
          ItemSeparatorComponent={() => <View style={styles.rowDivider} />}
          renderItem={({ item }) => {
            const done = scannedCodes.has(item.code);
            const scan = sess?.scans.find((s) => s.qr_code === item.code);
            return (
              <Pressable
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
                onPress={() => router.push({ pathname: "/validate", params: { code: item.code } })}
                testID={`checkpoint-row-${item.code}`}
              >
                <View style={[styles.statusDot, { backgroundColor: done ? colors.success : colors.surfaceTertiary }]}>
                  <Ionicons
                    name={done ? "checkmark" : "ellipse-outline"}
                    size={done ? 16 : 12}
                    color={done ? colors.onSuccess : colors.onSurfaceTertiary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{item.name}</Text>
                  <Text style={styles.rowMeta}>
                    {item.code}{item.client ? ` · ${item.client}` : ""}
                  </Text>
                  {item.description ? (
                    <Text style={styles.rowDesc} numberOfLines={1}>{item.description}</Text>
                  ) : null}
                  {done ? (
                    <View style={styles.scanBadges}>
                      {scan?.photo_base64 ? (
                        <View style={styles.badge}>
                          <Ionicons name="camera" size={12} color={colors.brand} />
                          <Text style={styles.badgeTxt}>FOTO</Text>
                        </View>
                      ) : null}
                      {scan?.note ? (
                        <View style={styles.badge}>
                          <Ionicons name="document-text" size={12} color={colors.brand} />
                          <Text style={styles.badgeTxt}>NOTA</Text>
                        </View>
                      ) : null}
                      <Text style={styles.scanTime}>
                        {scan?.scanned_at ? new Date(scan.scanned_at).toLocaleTimeString("pt-PT").slice(0, 5) : ""}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <Text style={[styles.rowStatusLabel, { color: done ? colors.success : colors.onSurfaceTertiary }]}>
                    {done ? "OK" : "PEND."}
                  </Text>
                  <Ionicons name={done ? "create-outline" : "camera-outline"} size={16} color={colors.onSurfaceTertiary} />
                </View>
              </Pressable>
            );
          }}
        />
      )}

      {/* Sticky bottom CTAs */}
      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.7 }]}
          onPress={endRound}
          testID="finish-round-btn"
        >
          <Ionicons name="flag" size={18} color={colors.onSurface} />
          <Text style={styles.secondaryTxt}>RELATÓRIO</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
          onPress={() => router.push("/scanner")}
          testID="scan-qr-btn"
        >
          <Ionicons name="qr-code" size={22} color={colors.onBrandPrimary} />
          <Text style={styles.primaryTxt}>LER QR CODE</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  guardName: { color: colors.onSurface, fontSize: fontSize.xl, fontWeight: "700" },
  guardId: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  metrics: { flexDirection: "row", paddingVertical: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.divider, backgroundColor: colors.surfaceSecondary },
  metricCell: { flex: 1, alignItems: "center" },
  metricDivider: { width: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
  metricLabel: { color: colors.onSurfaceTertiary, fontSize: 10, fontWeight: "700", letterSpacing: 1.5, marginBottom: spacing.xs },
  metricValue: { color: colors.onSurface, fontSize: 26, fontWeight: "800", letterSpacing: 1 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.lg, paddingHorizontal: spacing.lg, gap: spacing.md },
  rowDivider: { height: 1, backgroundColor: colors.divider, marginHorizontal: spacing.lg },
  statusDot: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rowName: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  rowMeta: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  rowDesc: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2, fontStyle: "italic" },
  rowStatusLabel: { fontSize: fontSize.sm, fontWeight: "800", letterSpacing: 1 },
  scanBadges: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xs, flexWrap: "wrap" },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.brandTertiary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.sm },
  badgeTxt: { color: colors.brand, fontSize: 10, fontWeight: "800", letterSpacing: 0.5 },
  scanTime: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "600" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.xl, gap: spacing.md },
  emptyTxt: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700", marginTop: spacing.md, textAlign: "center" },
  emptySub: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, textAlign: "center" },
  errorTxt: { color: colors.error, fontSize: fontSize.base, textAlign: "center" },
  smallBtn: { backgroundColor: colors.surfaceTertiary, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md },
  smallBtnTxt: { color: colors.onSurface, fontWeight: "700" },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.lg, flexDirection: "row", gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface },
  primaryBtn: { flex: 1.2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 16 },
  primaryTxt: { color: colors.onBrandPrimary, fontSize: 16, fontWeight: "800", letterSpacing: 1 },
  secondaryBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.surfaceTertiary, borderRadius: radius.md, paddingVertical: 16, borderWidth: 1, borderColor: colors.borderStrong },
  secondaryTxt: { color: colors.onSurface, fontSize: 15, fontWeight: "700", letterSpacing: 1 },
});
