import { parseSaved, SavedData } from '../model';
import { convertLegacy } from './convert';

export const DATA_KEY = 'sekigae.cross-platform.v1';
export const MIGRATION_KEY = 'sekigae.legacy-migration.v1';
type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<unknown>;
};
export type MigrationResult =
  | { status: 'existing' | 'migrated'; saved: SavedData }
  | { status: 'none' | 'skipped'; saved: null };

// Dependency injection keeps conversion and failure/retry behavior testable
// without an emulator. All app storage operations are serialized by storage.ts.
export async function migrateLegacy(storage: Storage, readLegacy: () => Promise<string | null | undefined>): Promise<MigrationResult> {
  const current = await storage.getItem(DATA_KEY);
  // Never overwrite a new-format save, including when migration previously
  // wrote the data but crashed before writing its completion marker.
  if (current !== null) return { status: 'existing', saved: parseSaved(current) };
  if (await storage.getItem(MIGRATION_KEY) !== null) return { status: 'skipped', saved: null };
  const raw = await readLegacy();
  if (raw === undefined) return { status: 'skipped', saved: null };
  const saved = raw === null ? null : convertLegacy(raw);
  if (saved) {
    const serialized = JSON.stringify(saved);
    await storage.setItem(DATA_KEY, serialized);
    // Verify persisted data before recording completion. A failed read/write
    // leaves the original preferences untouched and allows another attempt.
    if (await storage.getItem(DATA_KEY) !== serialized) throw new Error('移行データを保存できませんでした。再試行してください。');
  }
  await storage.setItem(MIGRATION_KEY, saved ? 'migrated' : 'no-legacy-data');
  return saved ? { status: 'migrated', saved } : { status: 'none', saved: null };
}
