import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleAnalysis } from './api';

const KEY = 'glimmr_guest_results';
const MAX_RESULTS = 20;

export interface GuestResult {
  id: string;
  analysis: StyleAnalysis;
  occasion?: string;
  createdAt: string;
}

export async function saveGuestResult(
  analysis: StyleAnalysis,
  occasion?: string
): Promise<GuestResult> {
  const existing = await getGuestResults();
  const entry: GuestResult = {
    id: Date.now().toString(),
    analysis,
    occasion,
    createdAt: new Date().toISOString(),
  };
  const updated = [entry, ...existing].slice(0, MAX_RESULTS);
  await AsyncStorage.setItem(KEY, JSON.stringify(updated));
  return entry;
}

export async function getGuestResults(): Promise<GuestResult[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as GuestResult[];
  } catch {
    return [];
  }
}

export async function clearGuestResults(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
