import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';

type LegacyStorageModule = { readLegacyData(): Promise<string | null> };

export async function readLegacyData(): Promise<string | null | undefined> {
  // Expo Go has neither our custom module nor the old app's sandbox.
  // Skip without marking migration complete; a native build must still check.
  if (isRunningInExpoGo()) return undefined;
  const module = requireOptionalNativeModule<LegacyStorageModule>('SekigaeLegacyStorage');
  if (!module) {
    throw new Error('旧版データの移行にはネイティブビルドが必要です。Expo Goでは移行できません。');
  }
  return module.readLegacyData();
}
