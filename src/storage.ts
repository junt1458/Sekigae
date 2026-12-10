import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseSaved, SavedData } from './model';
import { DATA_KEY, MIGRATION_KEY, migrateLegacy } from './legacy/migrate';
import { readLegacyData } from './legacy/native';

// Serialize startup migration, reads, writes and deletion to prevent a late
// import from resurrecting deleted data or overwriting a new save.
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(action: () => Promise<T>): Promise<T> {
  const pending = queue.then(action);
  queue = pending.catch(() => undefined);
  return pending;
}
export function initializeStorage() {
  return exclusive(() => migrateLegacy(AsyncStorage, readLegacyData));
}
export function loadData(): Promise<SavedData | null> {
  return exclusive(async () => (await migrateLegacy(AsyncStorage, readLegacyData)).saved);
}
export function saveData(data: SavedData): Promise<void> {
  return exclusive(async () => {
    parseSaved(JSON.stringify(data));
    await AsyncStorage.setItem(DATA_KEY, JSON.stringify(data));
  });
}
export function deleteData(): Promise<void> {
  return exclusive(async () => {
    // Write the tombstone first: a crash after deletion must not re-import
    // the old, deliberately preserved UserDefaults / SharedPreferences.
    await AsyncStorage.setItem(MIGRATION_KEY, 'deleted');
    await AsyncStorage.removeItem(DATA_KEY);
  });
}
