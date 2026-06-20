import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, RefreshControl, TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { colors, spacing, radius, fontSize } from "@/src/theme";
import { api, tokenStorage } from "@/src/api";

export default function AdminDashboard() {
  const [rounds, setRounds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await api.listRounds(search.trim() ? { guard: search.trim() } : undefined);
      setRounds(res);
    } catch (e: any) {
      if (e.message?.toLowerCase().includes("não autorizado") || e.message?.toLowerCase().includes("token")) {
        await tokenStorage.clear();
        router.replace("/admin/login");
        return;
      }
      setError(e.message || "Erro a carregar rondas");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  async function logout() {
    await tokenStorage.clear();
    router.replace("/");
  }

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]} testID="admin-dashboard-screen">
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Dashboard Admin</Text>
          <Text style={styles.headerSub}>{rounds.length} ronda(s)</Text>
        </View>
        <Pressable onPress={() => router.push("/admin/license")} style={styles.iconBtn} testID="open-license-btn">
          <Ionicons name="card" size={22} color={colors.brand} />
        </Pressable>
        <Pressable onPress={() => router.push("/admin/checkpoints")} style={styles.iconBtn} testID="open-checkpoints-btn">
          <Ionicons name="qr-code" size={22} color={colors.brand} />
        </Pressable>
        <Pressable onPress={logout} style={styles.iconBtn} testID="admin-logout-btn">
          <Ionicons name="log-out-outline" size={22} color={colors.onSurfaceTertiary} />
        </Pressable>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.onSurfaceTertiary} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          placeholder="Pesquisar por segurança ou nº..."
          placeholderTextColor={colors.onSurfaceTertiary}
          style={styles.searchInput}
          autoCapitalize="none"
          returnKeyType="search"
          testID="admin-search-input"
        />
        {search ? (
          <Pressable onPress={() => { setSearch(""); load(); }} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.onSurfaceTertiary} />
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.brand} size="large" style={{ marginTop: 60 }} />
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errTxt}>{error}</Text>
          <Pressable onPress={load} style={styles.smallBtn}><Text style={styles.smallBtnTxt}>Tentar de novo</Text></Pressable>
        </View>
      ) : rounds.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="clipboard-outline" size={56} color={colors.onSurfaceTertiary} />
          <Text style={styles.emptyTxt}>Nenhum relatório submetido.</Text>
        </View>
      ) : (
        <FlatList
          data={rounds}
          keyExtractor={(it) => it.id}
          refreshControl={<RefreshControl tintColor={colors.brand} refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderItem={({ item }) => {
            const date = new Date(item.started_at || item.created_at);
            return (
              <Pressable
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
                onPress={() => router.push({ pathname: "/admin/round/[id]", params: { id: item.id } })}
                testID={`round-row-${item.id}`}
              >
                <View style={styles.rowIcon}>
                  <Ionicons name="shield-checkmark" size={22} color={colors.brand} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>
                    {item.guard_first_name} {item.guard_last_name}
                  </Text>
                  <Text style={styles.rowMeta}>
                    Nº {item.guard_employee_id}{item.client_name ? ` · ${item.client_name}` : ""}
                  </Text>
                  <Text style={styles.rowDate}>{date.toLocaleString("pt-PT")}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.rowPoints}>{item.scans?.length || 0}</Text>
                  <Text style={styles.rowPointsLabel}>pontos</Text>
                  {item.status === "edited" ? (
                    <Text style={styles.editedBadge}>EDITADO</Text>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.onSurfaceTertiary} />
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider, gap: spacing.sm },
  headerTitle: { color: colors.onSurface, fontSize: fontSize.xl, fontWeight: "800" },
  headerSub: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  searchWrap: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginHorizontal: spacing.lg, marginVertical: spacing.md, paddingHorizontal: spacing.md, paddingVertical: 10, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, color: colors.onSurface, fontSize: fontSize.base, paddingVertical: 4 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.md },
  emptyTxt: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, marginTop: spacing.md },
  errTxt: { color: colors.error, fontSize: fontSize.base, textAlign: "center" },
  smallBtn: { backgroundColor: colors.surfaceTertiary, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md },
  smallBtnTxt: { color: colors.onSurface, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.lg, paddingHorizontal: spacing.lg },
  divider: { height: 1, backgroundColor: colors.divider, marginHorizontal: spacing.lg },
  rowIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center" },
  rowName: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: "700" },
  rowMeta: { color: colors.onSurfaceSecondary, fontSize: fontSize.sm, marginTop: 2 },
  rowDate: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  rowPoints: { color: colors.brand, fontSize: 22, fontWeight: "800" },
  rowPointsLabel: { color: colors.onSurfaceTertiary, fontSize: 10, fontWeight: "700", letterSpacing: 1 },
  editedBadge: { color: colors.warning, fontSize: 9, fontWeight: "800", marginTop: 4, letterSpacing: 1 },
});
