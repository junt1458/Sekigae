import { Pressable, StyleSheet, Text, View } from 'react-native';
import { memo, useCallback, useMemo, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { Gender, SeatGender, Settings } from './model';
import { SeatArtwork } from './SeatArtwork';
import { fitSeatLabel, NAME_LINE_HEIGHT_RATIO, seatGridMetrics, SeatGridMetrics } from './seatTypography';

type Props = {
  settings: Settings;
  mode: 'layout' | 'gender' | 'fixed' | 'result';
  result?: (string | null)[] | null;
  onSeat?: (index: number) => void;
  rows?: readonly number[];
  columns?: readonly number[];
  appearance?: 'screen' | 'color' | 'monochrome';
  minimumNameFontSize?: number;
};
type CellProps = {
  index: number;
  row: number;
  column: number;
  aisle: boolean;
  metrics: SeatGridMetrics;
  minimumNameFontSize: number;
  enabled: boolean;
  gender: SeatGender;
  personGender: Gender | undefined;
  fixed: boolean;
  name: string | undefined;
  colored: boolean;
  monochrome: boolean;
  rotated: boolean;
  mode: Props['mode'];
  onSeat?: Props['onSeat'];
};

// Stable metrics + callback: changing one seat does not re-render the other
// native artwork/text trees.
const SeatCell = memo(function SeatCell({ index, row, column, aisle, metrics, minimumNameFontSize,
  enabled, gender, personGender, fixed, name, colored, monochrome, rotated, mode, onSeat }: CellProps) {
  const color = colored ? (gender === 'any' ? personGender ?? 'desk' : gender) : 'desk';
  const label = enabled ? name ?? (mode === 'gender' && gender === 'any' ? '男女' : mode === 'fixed' ? '＋' : '') : '';
  const markerHeight = fixed && enabled && !monochrome ? metrics.markerHeight : 0;
  const typography = fitSeatLabel(label, metrics.textWidth, Math.max(0, metrics.textHeight - markerHeight), minimumNameFontSize);
  return <Pressable
    accessibilityRole={onSeat ? 'button' : undefined}
    accessibilityLabel={`${row + 1}行${column + 1}列、${enabled ? `${gender === 'any' ? 'どちらでも' : gender === 'man' ? '男' : '女'}の席${name ? `、${name}` : ''}${fixed ? '、固定' : ''}` : '席なし'}`}
    disabled={!onSeat || (mode === 'fixed' && !enabled)}
    onPress={() => onSeat?.(index)}
    style={({ pressed }) => [styles.seat, aisle && { marginRight: metrics.aisleGap }, pressed && styles.pressed]}>
    <SeatArtwork enabled={enabled} color={color} monochrome={monochrome} />
    {label !== '' && <View pointerEvents="none" style={[styles.labelArea, {
      left: metrics.textInset, right: metrics.textInset,
      top: metrics.textInset + markerHeight, bottom: metrics.textInset,
    }]}>
      <Text testID="seat-name" numberOfLines={typography.lines} ellipsizeMode="tail"
        style={[styles.name, { fontSize: typography.fontSize, lineHeight: typography.lineHeight,
          width: typography.width, height: typography.height }, rotated && styles.rotated]}>{label}</Text>
    </View>}
    {fixed && enabled && !monochrome && <Text testID="seat-fixed-marker" style={[styles.fixed, {
      top: metrics.textInset, right: metrics.textInset, fontSize: metrics.markerFontSize,
      lineHeight: metrics.markerHeight, height: metrics.markerHeight,
    }]}>●</Text>}
  </Pressable>;
});

export const SeatGrid = memo(function SeatGrid({ settings, mode, result, onSeat, rows, columns,
  appearance = 'screen', minimumNameFontSize = 6 }: Props) {
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setBounds(current => current.width === width && current.height === height ? current : { width, height });
  }, []);
  const people = useMemo(() => new Map(settings.people.map(p => [p.id, p])), [settings.people]);
  const rowIndices = useMemo(() => rows ?? Array.from({ length: settings.rows }, (_, index) => index), [rows, settings.rows]);
  const columnIndices = useMemo(() => columns ?? Array.from({ length: settings.columns }, (_, index) => index), [columns, settings.columns]);
  const metrics = useMemo(() => seatGridMetrics(bounds.width, bounds.height, rowIndices.length, columnIndices.length,
    columnIndices.filter((column, position) => (column + 1) % 2 === 0 && position < columnIndices.length - 1).length),
  [bounds.width, bounds.height, rowIndices.length, columnIndices]);
  const colored = appearance === 'color' || mode === 'gender' || (mode !== 'layout' && settings.colored);
  return <View testID="seat-grid" onLayout={onLayout} style={[styles.grid, { padding: metrics.padding, gap: metrics.rowGap }]}>
    {rowIndices.map(row =>
      <View key={row} style={[styles.row, { gap: metrics.columnGap }]}>
        {columnIndices.map((col, position) => {
          // Legacy layout is column-major: eight seats per column.
          const index = col * settings.rows + row;
          const seat = settings.seats[index];
          const id = mode === 'result' ? result?.[index] : seat.fixed;
          return <SeatCell key={col} index={index} row={row} column={col}
            metrics={metrics} minimumNameFontSize={minimumNameFontSize}
            aisle={(col + 1) % 2 === 0 && position < columnIndices.length - 1} enabled={seat.enabled} gender={seat.gender}
            personGender={id ? people.get(id)?.gender : undefined}
            fixed={!!seat.fixed} name={id ? people.get(id)?.name : undefined} colored={colored} monochrome={appearance === 'monochrome'}
            rotated={settings.rotated && mode === 'result'} mode={mode} onSeat={onSeat} />;
        })}
      </View>)}
    <Text testID="seat-front" numberOfLines={1} ellipsizeMode="tail" style={[styles.front, {
      height: metrics.frontHeight, fontSize: metrics.frontFontSize,
      lineHeight: metrics.frontFontSize * NAME_LINE_HEIGHT_RATIO,
    }]}>教 卓</Text>
  </View>;
});

const styles = StyleSheet.create({
  grid: { flex: 1, minWidth: 0, minHeight: 0, width: '100%', overflow: 'hidden' },
  row: { flex: 1, flexDirection: 'row', minHeight: 0 },
  seat: { flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden' },
  labelArea: { position: 'absolute', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  name: { fontFamily: 'BokutachinoGothic', color: '#000', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  fixed: { position: 'absolute', fontFamily: 'BokutachinoGothic', color: '#44311d', includeFontPadding: false },
  front: { textAlign: 'center', fontFamily: 'Kazesawa-Bold', color: '#000', includeFontPadding: false },
  rotated: { transform: [{ rotate: '180deg' }] },
  pressed: { opacity: 0.6 },
});
