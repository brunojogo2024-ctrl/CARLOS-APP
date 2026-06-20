// Simple in-memory session store for the active patrol round
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Scan = {
  qr_code: string;
  checkpoint_id?: string;
  checkpoint_name?: string;
  scanned_at: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  note?: string;
  photo_base64?: string;
};

export type GuardSession = {
  firstName: string;
  lastName: string;
  employeeId: string;
  clientName: string;
  clientContact: string;
  startedAt: string;
  scans: Scan[];
};

const KEY = "ronda_active_session";

export const session = {
  async load(): Promise<GuardSession | null> {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as GuardSession) : null;
    } catch {
      return null;
    }
  },
  async save(s: GuardSession) {
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
  },
  async clear() {
    await AsyncStorage.removeItem(KEY);
  },
};
