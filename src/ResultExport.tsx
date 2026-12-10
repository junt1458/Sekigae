import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { ActivityIndicator, Image, Modal, PixelRatio, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { EXPORT_MODES, exportLayout, ExportMode } from './exportLayout';
import { Settings } from './model';
import { SeatGrid } from './SeatGrid';
import { DeviceSafeArea } from './DeviceSafeArea';
import { writeResultImage } from './imageExport';
import { MODAL_SUPPORTED_ORIENTATIONS } from './modalPolicy';
import { A4_EXPORT_SIZE, EXPORT_CANVAS_SIZE, exportCaptureSize, fitExportPreview } from './exportCanvas';

export function ResultExport({ settings, result, share, onClose }: {
  settings: Settings; result: (string | null)[]; share: boolean; onClose: () => void;
}) {
  const [mode, setMode] = useState<ExportMode>('screen');
  const [appearance, setAppearance] = useState<'color' | 'monochrome'>('color');
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const capture = useRef<ComponentRef<typeof View>>(null);
  const inFlight = useRef(false);
  const geometry = exportLayout(settings, mode, EXPORT_CANVAS_SIZE.width, EXPORT_CANVAS_SIZE.height);
  async function save() {
    if (inFlight.current || !size.width || !size.height) return;
    inFlight.current = true; setBusy(true); setStatus('');
    try {
      if (Platform.OS === 'web') throw new Error('画像の保存・共有はiOS / Androidアプリでご利用ください。');
      await writeResultImage(share, {
        requestPermission: async () => (await requestPermissionsAsync(true, ['photo'])).granted,
        sharingAvailable: Sharing.isAvailableAsync,
        capture: async () => {
          const uri = await captureRef(capture, { format: 'png', quality: 1, result: 'tmpfile',
            ...exportCaptureSize(Platform.OS, PixelRatio.get()) });
          try {
            const actual = await Image.getSize(uri);
            if (actual.width !== A4_EXPORT_SIZE.width || actual.height !== A4_EXPORT_SIZE.height) {
              throw new Error(`出力サイズが一致しません（${actual.width}×${actual.height}px）。保存を中止しました。`);
            }
            return uri;
          } catch (error) {
            releaseCapture(uri);
            throw error;
          }
        },
        // Use SDK 58's actual save API, not its deprecated compatibility shim.
        createAsset: uri => Asset.create(uri),
        share: uri => Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: '席替えの結果' }),
        release: releaseCapture,
      });
      setStatus(share ? '共有画面を閉じました。' : '写真に保存しました。');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '画像を保存できませんでした。もう一度お試しください。');
    } finally {
      inFlight.current = false; setBusy(false);
    }
  }
  return <Modal visible supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
    onRequestClose={() => { if (!busy) onClose(); }}>
    <DeviceSafeArea style={{ flex: 1, backgroundColor: '#fff' }}><View style={styles.dialog} accessibilityViewIsModal>
    <Text accessibilityRole="header" style={styles.title}>{share ? '共有する画像' : '保存する画像'}</Text>
    <View style={styles.body}>
      <View style={styles.previewColumn}>
      <View testID="export-preview-area" style={styles.previewArea} onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        const { width: w, height: h } = fitExportPreview(width, height);
        setSize(current => current.width === w && current.height === h ? current : { width: w, height: h });
      }}>
        <View testID="export-preview" style={{ width: size.width, height: size.height, overflow: 'hidden' }}>
          <View style={{ ...EXPORT_CANVAS_SIZE, transformOrigin: 'top left',
            transform: [{ scale: size.width / EXPORT_CANVAS_SIZE.width }] }}>
            <View ref={capture} collapsable={false} style={[styles.canvas, EXPORT_CANVAS_SIZE]}>
              <View style={{ width: geometry.width, height: geometry.height }}>
                <SeatGrid settings={settings} mode="result" result={result} rows={geometry.rows} columns={geometry.columns}
                  appearance={appearance} minimumNameFontSize={1} />
              </View>
            </View>
          </View>
        </View>
      </View>
      <Text testID="export-guidance" style={styles.hint}>A4横相当（3508×2480px）で席表を書き出します。</Text>
      {status !== '' && <Text accessibilityLiveRegion="polite" role="status" style={styles.hint}>{status}</Text>}
      {busy && <ActivityIndicator accessibilityLabel="画像を書き出し中" />}
      </View>
      <View style={styles.options}>
        <View style={styles.colorOptions}>
          {([{ value: 'color', title: 'カラー' }, { value: 'monochrome', title: '白黒（枠と名前）' }] as const).map(option =>
            <Pressable key={option.value} accessibilityRole="radio" aria-checked={appearance === option.value}
              accessibilityState={{ checked: appearance === option.value, disabled: busy }}
              disabled={busy} onPress={() => { setAppearance(option.value); setStatus(''); }} style={styles.button}>
              <Text style={styles.link}>{appearance === option.value ? '● ' : '○ '}{option.title}</Text>
            </Pressable>)}
        </View>
        {EXPORT_MODES.map(option => <Pressable key={option.mode} accessibilityRole="radio"
          aria-checked={mode === option.mode}
          accessibilityState={{ checked: mode === option.mode, disabled: busy }}
          disabled={busy} onPress={() => { setMode(option.mode); setStatus(''); }} style={styles.button}>
          <Text style={styles.link}>{mode === option.mode ? '● ' : '○ '}{option.title}</Text>
        </Pressable>)}
      </View>
    </View>
    <View style={styles.footer}>
        <Pressable accessibilityRole="button" disabled={busy || !size.width} onPress={() => void save()} style={[styles.button, styles.footerButton]}>
          <Text style={styles.link}>{share ? 'この画像を共有' : 'この画像を写真に保存'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={onClose} style={[styles.button, styles.footerButton]}>
          <Text style={styles.link}>閉じる</Text>
        </Pressable>
    </View>
  </View></DeviceSafeArea></Modal>;
}

const styles = StyleSheet.create({
  dialog: { width: '100%', height: '100%', backgroundColor: '#fff', padding: 8, gap: 8 },
  title: { fontFamily: 'Kazesawa-Bold', fontSize: 20, textAlign: 'center' },
  body: { flex: 1, minHeight: 0, flexDirection: 'row', gap: 8 },
  previewColumn: { flex: 1, minWidth: 0, minHeight: 0, gap: 4 },
  previewArea: { flex: 1, minWidth: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#eee' },
  canvas: { backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  options: { width: '40%', maxWidth: 300, justifyContent: 'space-evenly', gap: 4 },
  colorOptions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  footer: { flexDirection: 'row', gap: 8 },
  footerButton: { flex: 1, minHeight: 48 },
  button: { minHeight: 36, justifyContent: 'center', padding: 4 },
  link: { color: '#1900ff', fontFamily: 'BokutachinoGothic', fontSize: 16, textAlign: 'center' },
  hint: { fontSize: 12, textAlign: 'center', flexShrink: 1 },
});
