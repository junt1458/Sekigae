import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseSaved, SavedData } from './model';

const KEY = 'sekigae.cross-platform.v1';
export async function loadData(): Promise<SavedData | null> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? parseSaved(raw) : null;
}
export async function saveData(data: SavedData): Promise<void> {
  parseSaved(JSON.stringify(data));
  await AsyncStorage.setItem(KEY, JSON.stringify(data));
}
export async function deleteData(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
