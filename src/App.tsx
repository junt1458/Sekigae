import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, BackHandler, ImageBackground, Keyboard, KeyboardAvoidingView,
  Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput,
  useWindowDimensions, View,
} from 'react-native';
import { useFonts } from 'expo-font';
import { useAssets } from 'expo-asset';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { buildSavedData, createSettings, draw, fitGridToPeople, Gender, LIMIT, MAX_GRID_DIMENSION, nextSeatGender,
  resizeArrangement, seatAccepts, Settings, validate } from './model';
import { deleteData, initializeStorage, loadData, saveData } from './storage';
import { SeatGrid } from './SeatGrid';
import { RemotePage } from './RemotePage';
import { useAdaptiveOrientation } from './useAdaptiveOrientation';
import { APP_IMAGES, PRELOAD_IMAGES } from './images';
import { DeviceRegionsProvider, DeviceSafeArea } from './DeviceSafeArea';
import { ResultExport } from './ResultExport';
import { HomeVersion } from './HomeVersion';
import { HomeTitle } from './HomeTitle';
import { MODAL_SUPPORTED_ORIENTATIONS } from './modalPolicy';
import { observeKeyboardVisibility } from './keyboardVisibility';
import { KeyboardDismissArea } from './KeyboardDismissArea';

type Screen = 'home' | 'count' | 'layout' | 'gender' | 'details' | 'names' | 'fixed' | 'drawing' | 'result' | 'usage' | 'info';
const titles: Record<Screen, string> = {
  home: '席替え', count: '人数の設定', layout: '席の配置', gender: '男女設定',
  details: '詳細設定', names: '名前の設定', fixed: '席固定の設定',
  drawing: '抽選中', result: '抽選結果', usage: '使い方', info: 'お知らせ',
};
const parents: Partial<Record<Screen, Screen>> = {
  count: 'home', layout: 'count', gender: 'layout', details: 'gender',
  names: 'details', fixed: 'details', result: 'details', usage: 'home', info: 'home',
};
function message(error: unknown) {
  Alert.alert('確認', error instanceof Error ? error.message : '処理に失敗しました。もう一度お試しください。');
}
const CompactContext = createContext(false);
function Button({ title, onPress, disabled = false, secondary = false }:
  { title: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  const compact = useContext(CompactContext);
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={() => { Keyboard.dismiss(); onPress(); }}
    style={({ pressed }) => [styles.button, compact && styles.compactButton, (pressed || disabled) && styles.dim]}>
    <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text>
  </Pressable>;
}
function Toggle({ label, value, onChange, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; testID: string }) {
  return <View style={styles.toggle}><Text style={styles.label}>{label}</Text>
    <Switch testID={testID} accessibilityLabel={label} value={value} onValueChange={onChange} /></View>;
}
function GridDimension({ label, value, onChange }: { label: '列' | '行'; value: number; onChange: (value: number) => void }) {
  return <View style={styles.dimensionRow}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}を減らす`} disabled={value === 1}
      onPress={() => onChange(value - 1)} style={[styles.dimensionButton, value === 1 && styles.dim]}>
      <Text style={styles.buttonText}>−</Text>
    </Pressable>
    <Text style={styles.hint}>{label}: {value}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}を増やす`} disabled={value === MAX_GRID_DIMENSION}
      onPress={() => onChange(value + 1)} style={[styles.dimensionButton, value === MAX_GRID_DIMENSION && styles.dim]}>
      <Text style={styles.buttonText}>＋</Text>
    </Pressable>
  </View>;
}

export default function App() {
  useAdaptiveOrientation();
  const [attempt, setAttempt] = useState(0);
  return <LoadedApp key={attempt} onRetry={() => setAttempt(current => current + 1)} />;
}

function LoadedApp({ onRetry }: { onRetry: () => void }) {
  const [images, imageError] = useAssets(PRELOAD_IMAGES);
  const [fonts, fontError] = useFonts({
    'BokutachinoGothic': require('../assets/bokutachi.otf'),
    'Kazesawa-Bold': require('../assets/Kazesawa-Bold.ttf'),
  });
  if (fontError) return <View style={[styles.loading, { padding: 24, gap: 16 }]}>
    <Text accessibilityRole="alert" style={{ color: '#000', fontSize: 18 }}>フォントを読み込めませんでした。</Text>
    <Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}>
      <Text style={{ color: '#1900ff', fontSize: 25 }}>再試行</Text>
    </Pressable>
  </View>;
  if ((!fonts && !fontError) || (!images && !imageError)) return <View style={styles.loading}><ActivityIndicator accessibilityLabel="読み込み中" /></View>;
  return <SafeAreaProvider><DeviceRegionsProvider><Main /></DeviceRegionsProvider></SafeAreaProvider>;
}

function Main() {
  const [screen, setScreen] = useState<Screen>('home');
  const [settings, setSettings] = useState<Settings>(() => createSettings(10, 10));
  const [men, setMen] = useState('10');
  const [women, setWomen] = useState('10');
  const [result, setResult] = useState<(string | null)[] | null>(null);
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  const [initializing, setInitializing] = useState(true);
  const [migrationAttempt, setMigrationAttempt] = useState(0);
  const [migrationError, setMigrationError] = useState<string | null>(null);
  const [migrationNotice, setMigrationNotice] = useState(false);
  const window = useWindowDimensions();
  const [bounds, setBounds] = useState({ width: window.width, height: window.height });
  const { width, height } = bounds;
  const [exporting, setExporting] = useState<'save' | 'share' | null>(null);
  const [gridNotice, setGridNotice] = useState('');
  const drawing = screen === 'drawing';
  const drawingGuard = useRef(false);
  const wide = width >= 700 || width > height;
  const compact = height < 500;
  const back = useCallback(() => {
    if (busy || initializing || drawing) return true;
    if (selectedSeat !== null) { setSelectedSeat(null); return true; }
    if (parents[screen]) { setScreen(parents[screen]!); return true; }
    return false;
  }, [screen, selectedSeat, busy, initializing, drawing]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', back);
    return () => sub.remove();
  }, [back]);
  useEffect(() => observeKeyboardVisibility(Keyboard, Platform.OS, setKeyboardVisible), []);
  useEffect(() => {
    let active = true;
    setInitializing(true);
    setMigrationError(null);
    initializeStorage().then(outcome => {
      if (!active) return;
      // Validate / migrate stored data here, but only restore it into the
      // working session when the user explicitly presses the load button.
      if (outcome.status === 'migrated') setMigrationNotice(true);
    }).catch(error => {
      if (active) setMigrationError(error instanceof Error ? error.message : '旧版データの移行に失敗しました。');
    }).finally(() => {
      if (active) setInitializing(false);
    });
    return () => { active = false; };
  }, [migrationAttempt]);

  async function task(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); } catch (error) { message(error); } finally { setBusy(false); }
  }
  const updateSeat = useCallback((index: number, change: Partial<Settings['seats'][number]>) => {
    setSettings(current => ({
      ...current, seats: current.seats.map((s, i) => i === index ? { ...s, ...change } : s),
    }));
  }, []);
  function nextCount() {
    try {
      if (!/^\d+$/.test(men) || !/^\d+$/.test(women)) throw new Error('人数を半角数字で入力してください。');
      const m = Number(men), w = Number(women);
      const dimensions = fitGridToPeople(settings.columns, settings.rows, m + w);
      const next = createSettings(m, w, dimensions.columns, dimensions.rows);
      if (settings.people.filter(p => p.gender === 'man').length !== m ||
          settings.people.filter(p => p.gender === 'woman').length !== w) {
        setSettings(next);
        setResult(null);
      }
      setGridNotice('');
      setScreen('layout');
    } catch (error) { message(error); }
  }
  function startNew() {
    setSettings(createSettings(10, 10)); setResult(null);
    setMen('10'); setWomen('10'); setSelectedSeat(null); setGridNotice('');
    setScreen('count');
  }
  function changeGrid(columns: number, rows: number) {
    try {
      const next = resizeArrangement(settings, result, columns, rows);
      setSettings(next.settings); setResult(next.result);
      setGridNotice(next.movedSeats ? `${next.movedSeats}席を範囲内の空きへ移動しました。` : '');
    } catch (error) {
      setGridNotice(error instanceof Error ? error.message : '行・列を変更できませんでした。');
    }
  }
  function lottery() {
    if (drawingGuard.current || busy) return;
    const error = validate(settings);
    if (error) { message(new Error(error)); return; }
    drawingGuard.current = true;
    setScreen('drawing');
  }
  useEffect(() => {
    if (!drawing) return;
    // Intentional reveal interval requested by the user, not a workaround
    // for asset loading. Both initial draws and "もう一度" use this path.
    const timer = setTimeout(() => {
      try { setResult(draw(settings)); setScreen('result'); }
      catch (error) { message(error); setScreen('details'); }
      finally { drawingGuard.current = false; }
    }, 1000);
    return () => clearTimeout(timer);
  }, [drawing, settings]);
  async function restore() {
    await task(async () => {
      const saved = await loadData();
      if (!saved) throw new Error('保存されているデータはありません。');
      setSettings(saved.settings); setResult(saved.result);
      setGridNotice('');
      setMen(String(saved.settings.people.filter(p => p.gender === 'man').length));
      setWomen(String(saved.settings.people.filter(p => p.gender === 'woman').length));
      setScreen('layout');
    });
  }
  function confirmDelete() {
    Alert.alert('確認', '保存されているデータを削除しますか？', [
      { text: 'いいえ', style: 'cancel' },
      { text: 'はい', style: 'destructive', onPress: () => Alert.alert('警告', '削除したデータは復元できません。よろしいですか？', [
        { text: 'いいえ', style: 'cancel' },
        { text: '削除', style: 'destructive', onPress: () => void task(async () => {
          await deleteData(); setSettings(createSettings(10, 10)); setResult(null);
          setMen('10'); setWomen('10'); setMigrationNotice(false); setMigrationError(null);
          Alert.alert('完了', '削除しました。');
        }) },
      ]) },
    ]);
  }
  async function save() {
    await task(async () => {
      const next = buildSavedData(settings, result);
      await saveData(next);
      setSettings(next.settings); setResult(next.result);
      Alert.alert('完了', next.result ? '今回のデータを保存しました。次回は同じ席を避けて抽選します。' :
        '設定を保存しました。「前回のデータを読み込む」から再開できます。');
    });
  }
  const active = settings.seats.filter(s => s.enabled);
  const menSeats = active.filter(s => s.gender === 'man').length;
  const menCount = settings.people.filter(p => p.gender === 'man').length;
  const gridMode = screen === 'layout' ? 'layout' : screen === 'gender' ? 'gender' : screen === 'fixed' ? 'fixed' : 'result';
  const isGrid = ['layout', 'gender', 'fixed', 'result'].includes(screen);
  const tapSeat = useCallback((i: number) => {
    if (screen === 'fixed') { setSelectedSeat(i); return; }
    setSettings(current => {
      const seat = current.seats[i];
      if (screen !== 'layout' && (screen !== 'gender' || !seat.enabled)) return current;
      const next = screen === 'layout'
        ? { ...seat, enabled: !seat.enabled, fixed: null }
        : { ...seat, gender: nextSeatGender(seat.gender), fixed: null };
      return { ...current, seats: current.seats.map((s, index) => index === i ? next : s) };
    });
  }, [screen]);

  if (initializing) return <View style={styles.loading}>
    <ActivityIndicator accessibilityLabel="保存データを確認中" />
    <Text style={styles.hint}>保存データを確認しています…</Text>
  </View>;

  return <CompactContext.Provider value={compact}><ImageBackground source={APP_IMAGES.background} resizeMode="cover" fadeDuration={0}
    onLayout={event => {
      const { width: w, height: h } = event.nativeEvent.layout;
      setBounds(current => current.width === w && current.height === h ? current : { width: w, height: h });
    }}
    imageStyle={styles.backgroundImage} style={styles.background}>
    <StatusBar hidden verticalBarBehaviorIOS="disabled" />
    <DeviceSafeArea testID="content-safe-area" style={styles.safe}
      edges={screen === 'home' ? ['right', 'left'] : undefined}>
      <KeyboardAvoidingView style={styles.flex} enabled={screen === 'names'}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <KeyboardDismissArea>
        <View testID="app-page" style={[styles.page, compact && styles.compactPage]}>
          {migrationError && <View style={styles.migrationBanner}>
            <Text accessibilityRole="alert" style={styles.hint}>{migrationError}{'\n'}旧データは変更していません。</Text>
            <Button title="移行を再試行" onPress={() => setMigrationAttempt(n => n + 1)} disabled={busy} />
          </View>}
          {migrationNotice && screen === 'home' && <View style={styles.migrationBanner}>
            <Text style={styles.hint}>旧版の保存データを引き継ぎました。</Text>
            <Button title="閉じる" onPress={() => setMigrationNotice(false)} />
          </View>}
          {screen === 'home' ? <>
            <View style={styles.homeTitle} />
            <View style={styles.homeActions}>
              <Button title="使い方" onPress={() => setScreen('usage')} />
              <Button title="スタート" onPress={startNew} disabled={busy} />
              <Button title="お知らせ" onPress={() => setScreen('info')} />
            </View>
            <View style={styles.delete}><Button title="データ削除" onPress={confirmDelete} disabled={busy} secondary /></View>
          </> : <>
            <View style={[styles.header, compact && styles.compactHeader]}><Button title="戻る" onPress={back} disabled={drawing} />
              <Text accessibilityRole="header" style={[styles.title, compact && styles.compactTitle]}>{titles[screen]}</Text><View style={styles.headerEnd} /></View>
            {screen === 'count' && <View style={[styles.center, compact && styles.compactCenter]}>
              <Text style={styles.label}>（合計{LIMIT}人まで）</Text>
              <View style={styles.countRow}>
                {([['男', men, setMen], ['女', women, setWomen]] as const).map(([label, value, change]) =>
                  <View style={styles.countField} key={label}><Text style={styles.countLabel}>{label}:</Text>
                    <TextInput accessibilityLabel={`${label}の人数`} keyboardType="number-pad" maxLength={String(LIMIT).length}
                      returnKeyType="done" submitBehavior="blurAndSubmit" onSubmitEditing={Keyboard.dismiss}
                      selectTextOnFocus value={value} onChangeText={change} style={styles.countInput} />
                    <Text style={styles.countLabel}>人</Text></View>)}
              </View>
              <Button title="前回のデータを読み込む" onPress={() => void restore()} disabled={busy} />
              <Button title="次へ" onPress={nextCount} />
            </View>}
            {drawing && <View style={styles.center}>
              <ActivityIndicator size="large" accessibilityLabel="抽選中" />
              <Text accessibilityLiveRegion="polite" style={styles.title}>抽選中…</Text>
            </View>}
            {isGrid && <View style={[styles.gridArea, wide && styles.gridWide]}>
              <View style={[styles.board, screen === 'result' && styles.resultBoard]}>
                <SeatGrid settings={settings} mode={gridMode} result={result}
                  onSeat={screen === 'result' ? undefined : tapSeat} />
              </View>
              <View style={[styles.gridControls, wide && styles.sideControls]}>
                {screen === 'layout' && <>
                  <Text style={styles.label}>{active.length}/{settings.people.length}</Text>
                  <View testID="grid-dimensions">
                    <GridDimension label="列" value={settings.columns} onChange={columns => changeGrid(columns, settings.rows)} />
                    <GridDimension label="行" value={settings.rows} onChange={rows => changeGrid(settings.columns, rows)} />
                  </View>
                  <Text accessibilityLiveRegion="polite" style={styles.hint}>
                    {gridNotice || '机をタップして使用する席を選んでください。'}
                  </Text>
                  <Button title="次へ" onPress={() => active.length === settings.people.length ? setScreen('gender') : message(new Error('使用する席の数と人数があっていません。'))} />
                </>}
                {screen === 'gender' && <>
                  <Text style={styles.label}>男の指定席: {menSeats}/{menCount}人</Text>
                  <Text style={styles.label}>女の指定席: {active.filter(s => s.gender === 'woman').length}/{settings.people.length - menCount}人</Text>
                  <Text style={styles.label}>どちらでも: {active.filter(s => s.gender === 'any').length}席</Text>
                  <Text style={styles.hint}>男→女→どちらでも、の順に切り替えます。</Text>
                  <Button title="次へ" onPress={() => { const error = validate(settings); if (error) message(new Error(error)); else setScreen('details'); }} />
                </>}
                {screen === 'fixed' && <>
                  <Text style={styles.hint}>席をタップして固定する人を選んでください。●は固定席です。</Text>
                  <Button title="すべて解除" onPress={() => setSettings(s => ({ ...s, seats: s.seats.map(seat => ({ ...seat, fixed: null })) }))} />
                  <Button title="完了" onPress={() => setScreen('details')} />
                </>}
                {screen === 'result' && <>
                  <Button title="もう一度" onPress={lottery} disabled={busy} />
                  <Button title="データを保存" onPress={() => void save()} disabled={busy} />
                  <Button title="写真に保存" onPress={() => setExporting('save')} disabled={busy} />
                  <Button title="共有" onPress={() => setExporting('share')} disabled={busy} />
                  <Button title="終了" disabled={busy} onPress={() => Alert.alert('終了', 'データは「データを保存」を押した場合のみ保存されます。終了しますか？', [
                    { text: 'キャンセル', style: 'cancel' }, { text: '終了', onPress: () => setScreen('home') },
                  ])} />
                </>}
              </View>
            </View>}
            {screen === 'details' && <View style={[styles.center, compact && styles.compactCenter]}>
              <View style={[styles.detailActions, compact && styles.compactDetailActions]}>
                <Button title="名前の設定" onPress={() => setScreen('names')} />
                <View style={styles.switches}>
                  <Toggle testID="color-switch" label="男女別で色を分ける" value={settings.colored} onChange={colored => setSettings(s => ({ ...s, colored }))} />
                  <Toggle testID="rotation-switch" label="名前を180度回転させる" value={settings.rotated} onChange={rotated => setSettings(s => ({ ...s, rotated }))} />
                </View>
                <Button title="席固定の設定" onPress={() => setScreen('fixed')} />
              </View>
              <View style={styles.footerActions}>
                <Button title="設定を保存" onPress={() => void save()} disabled={busy} />
                <Button title="抽選" onPress={lottery} disabled={busy} />
              </View>
            </View>}
            {screen === 'names' && <View style={styles.flex}>
              <ScrollView style={styles.flex} contentContainerStyle={styles.names} bounces={false}
                keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" testID="name-list">
                {(['man', 'woman'] as Gender[]).map(gender => <View key={gender} style={styles.nameGroup}>
                <Text style={styles.label}>{gender === 'man' ? '男' : '女'}</Text>
                {settings.people.filter(p => p.gender === gender).map(person =>
                  <View key={person.id} style={styles.nameRow}><Text style={styles.number}>{person.number}番</Text>
                    <TextInput accessibilityLabel={`${gender === 'man' ? '男' : '女'}${person.number}番の名前`}
                      returnKeyType="done" submitBehavior="blurAndSubmit" onSubmitEditing={Keyboard.dismiss}
                      value={person.name} maxLength={40} style={styles.nameInput}
                      onChangeText={name => setSettings(s => ({ ...s, people: s.people.map(p => p.id === person.id ? { ...p, name } : p) }))} />
                  </View>)}
                </View>)}
              </ScrollView>
              {!keyboardVisible && <View style={styles.footerActions}>
              <Button title="設定を保存" onPress={() => void save()} disabled={busy} />
              <Button title="完了" disabled={busy} onPress={() => {
                setSettings(s => ({ ...s, people: s.people.map(p => ({ ...p, name: p.name.trim() || `${p.number}番` })) }));
                setScreen('details');
              }} />
              </View>}
            </View>}
            {(screen === 'usage' || screen === 'info') && <RemotePage key={screen} page={screen} />}
          </>}
          {busy && <ActivityIndicator accessibilityLabel="処理中" style={styles.spinner} />}
        </View>
        </KeyboardDismissArea>
      </KeyboardAvoidingView>
    </DeviceSafeArea>
    {screen === 'home' && <HomeTitle width={width} height={height} />}
    {screen === 'home' && <HomeVersion width={width} height={height} />}
    {exporting && result && <ResultExport settings={settings} result={result} share={exporting === 'share'}
      onClose={() => setExporting(null)} />}
    <Modal visible={selectedSeat !== null} transparent animationType="fade"
      supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS} onRequestClose={() => setSelectedSeat(null)}>
      <View style={styles.scrim}><View accessibilityViewIsModal style={styles.dialog}>
        <Text style={styles.label}>固定する人を選択</Text>
        <ScrollView>
          <Button title="固定を解除" onPress={() => { if (selectedSeat !== null) updateSeat(selectedSeat, { fixed: null }); setSelectedSeat(null); }} />
          {selectedSeat !== null && settings.people.filter(p => seatAccepts(settings.seats[selectedSeat].gender, p.gender)).map(p => {
            const assigned = settings.seats.some((s, i) => i !== selectedSeat && s.fixed === p.id);
            return <Button key={p.id} title={`${settings.seats[selectedSeat].gender === 'any' ? `${p.gender === 'man' ? '男' : '女'} ` : ''}${p.number}番 ${p.name}${assigned ? '（他の席に固定済み）' : ''}`} disabled={assigned}
              onPress={() => { updateSeat(selectedSeat, { fixed: p.id }); setSelectedSeat(null); }} />;
          })}
        </ScrollView>
        <Button title="キャンセル" onPress={() => setSelectedSeat(null)} />
      </View></View>
    </Modal>
  </ImageBackground></CompactContext.Provider>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minHeight: 0 }, background: { flex: 1, minHeight: 0, overflow: 'hidden' },
  backgroundImage: { width: '100%', height: '100%' },
  safe: { flex: 1, minHeight: 0, backgroundColor: 'rgba(255,255,255,0.45)' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  page: { flex: 1, minHeight: 0, padding: 8, width: '100%', alignSelf: 'center' },
  compactPage: { padding: 8 },
  homeTitle: { flex: 1, minHeight: 0, justifyContent: 'center', alignItems: 'center' },
  homeActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', gap: 12, paddingVertical: 8 },
  delete: { alignItems: 'flex-start', paddingTop: 8, paddingLeft: 16, paddingBottom: 8 },
  button: { minHeight: 48, minWidth: 48, maxWidth: '100%', paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: 'BokutachinoGothic', color: '#1900ff', fontSize: 25, lineHeight: 30, textAlign: 'center', flexShrink: 1 },
  secondaryButtonText: { fontSize: 18, lineHeight: 24 },
  compactButton: { paddingVertical: 6, paddingHorizontal: 8 },
  dim: { opacity: 0.4 }, header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  headerEnd: { width: 64 }, title: { flex: 1, fontFamily: 'Kazesawa-Bold', fontSize: 30, textAlign: 'center', color: '#000' },
  compactHeader: { marginBottom: 4 },
  compactTitle: { fontSize: 24 },
  center: { flex: 1, justifyContent: 'space-evenly', alignItems: 'center', gap: 24, paddingVertical: 24 },
  compactCenter: { gap: 8, paddingVertical: 0 },
  label: { fontFamily: 'Kazesawa-Bold', fontSize: 18, color: '#000', textAlign: 'center', flexShrink: 1 },
  countRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 32 },
  countField: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countLabel: { fontFamily: 'Kazesawa-Bold', fontSize: 25 },
  countInput: { width: 64, backgroundColor: '#fff', borderRadius: 4, borderWidth: 1, borderColor: '#aaa', fontSize: 26, textAlign: 'center', padding: 8, color: '#000' },
  gridArea: { flex: 1, minHeight: 0, gap: 8 }, gridWide: { flexDirection: 'row' },
  board: { flex: 1, minWidth: 0, minHeight: 0 }, resultBoard: { backgroundColor: '#fff' },
  gridControls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sideControls: { width: 180, flexDirection: 'column', flexWrap: 'nowrap', justifyContent: 'space-evenly', gap: 2 },
  hint: { fontFamily: 'Kazesawa-Bold', fontSize: 14, textAlign: 'center', flexShrink: 1 },
  detailActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 24 },
  footerActions: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  dimensionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  dimensionButton: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  compactDetailActions: { gap: 8 },
  switches: { gap: 20 }, toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  names: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 24, paddingBottom: 24 },
  nameGroup: { flexGrow: 1, flexBasis: 280, gap: 8 }, nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  number: { width: 48, fontFamily: 'Kazesawa-Bold' },
  nameInput: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: '#aaa', borderRadius: 4, backgroundColor: '#fff', padding: 10, fontSize: 17, color: '#000' },
  spinner: { position: 'absolute', bottom: 8, right: 8 },
  migrationBanner: { backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 6, padding: 12, marginBottom: 12 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 480, maxHeight: '85%', padding: 20, backgroundColor: '#fff', borderRadius: 12, gap: 12 },
});
