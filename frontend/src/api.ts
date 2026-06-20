import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

const TOKEN_KEY = "ronda_admin_token";

export const tokenStorage = {
  async get(): Promise<string | null> {
    if (Platform.OS === "web") {
      try {
        return globalThis.localStorage?.getItem(TOKEN_KEY) ?? null;
      } catch {
        return null;
      }
    }
    return SecureStore.getItemAsync(TOKEN_KEY);
  },
  async set(value: string) {
    if (Platform.OS === "web") {
      try { globalThis.localStorage?.setItem(TOKEN_KEY, value); } catch {}
      return;
    }
    return SecureStore.setItemAsync(TOKEN_KEY, value);
  },
  async clear() {
    if (Platform.OS === "web") {
      try { globalThis.localStorage?.removeItem(TOKEN_KEY); } catch {}
      return;
    }
    return SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

async function request<T = any>(
  path: string,
  options: { method?: string; body?: any; auth?: boolean } = {}
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.auth) {
    const t = await tokenStorage.get();
    if (t) headers.Authorization = `Bearer ${t}`;
  }
  const res = await fetch(`${BASE_URL}/api${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  const data = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!res.ok) {
    const detail = (data && (data as any).detail) || res.statusText || "Erro";
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  return data as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<{ access_token: string; email: string }>("/auth/login", {
      method: "POST",
      body: { email, password },
    }),
  me: () => request("/auth/me", { auth: true }),
  // Checkpoints
  listCheckpoints: () => request<any[]>("/checkpoints"),
  createCheckpoint: (data: any) =>
    request("/checkpoints", { method: "POST", body: data, auth: true }),
  updateCheckpoint: (id: string, data: any) =>
    request(`/checkpoints/${id}`, { method: "PUT", body: data, auth: true }),
  deleteCheckpoint: (id: string) =>
    request(`/checkpoints/${id}`, { method: "DELETE", auth: true }),
  // Rounds
  createRound: (data: any) =>
    request("/rounds", { method: "POST", body: data }),
  listRounds: (params?: { guard?: string; from?: string; to?: string }) => {
    const q = new URLSearchParams();
    if (params?.guard) q.append("guard", params.guard);
    if (params?.from) q.append("from_date", params.from);
    if (params?.to) q.append("to_date", params.to);
    const qs = q.toString();
    return request<any[]>(`/rounds${qs ? `?${qs}` : ""}`, { auth: true });
  },
  getRound: (id: string) => request<any>(`/rounds/${id}`, { auth: true }),
  updateRound: (id: string, data: any) =>
    request(`/rounds/${id}`, { method: "PUT", body: data, auth: true }),
  deleteRound: (id: string) =>
    request(`/rounds/${id}`, { method: "DELETE", auth: true }),
  // License
  getLicense: () => request<any>("/license"),
  activateLicense: (plan: "monthly" | "annual") =>
    request("/license/activate", { method: "POST", body: { plan }, auth: true }),
  revokeLicense: () => request("/license/revoke", { method: "POST", auth: true }),
};

export { BASE_URL };
