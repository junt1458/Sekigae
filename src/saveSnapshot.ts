import { buildSavedData, SavedData, Settings } from './model';

type Update<T> = (update: (current: T) => T) => void;

export async function saveSnapshot(
  settings: Settings,
  result: (string | null)[] | null,
  persist: (data: SavedData) => Promise<void>,
  updateSettings: Update<Settings>,
  updateResult: Update<(string | null)[] | null>,
) {
  const saved = buildSavedData(settings, result);
  await persist(saved);
  // Saving may finish after the user edits or navigates. Normalize only the
  // snapshot that was saved; never replace newer edits / a newer draw.
  updateSettings(current => current === settings ? saved.settings : current);
  updateResult(current => current === result ? saved.result : current);
  return saved;
}
