import { Pressable, StyleSheet, Text, View } from 'react-native';
import { memo, useMemo } from 'react';
import { COLUMNS, Gender, ROWS, SeatGender, Settings } from './model';
import { SeatArtwork } from './SeatArtwork';

type Props = {
  settings: Settings;
  mode: 'layout' | 'gender' | 'fixed' | 'result';
  result?: (string | null)[] | null;
  onSeat?: (index: number) => void;
  rows?: readonly number[];
  columns?: readonly number[];
  appearance?: 'screen' | 'color' | 'monochrome';
};
type CellProps = {
  index: number;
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

// Primitive props + stable callback: changing one seat does not re-render
// the other 47 native artwork/text trees.
const SeatCell = memo(function SeatCell({ index, enabled, gender, personGender, fixed, name, colored, monochrome, rotated, mode, onSeat }: CellProps) {
  const row = index % ROWS, col = Math.floor(index / ROWS);
  const color = colored ? (gender === 'any' ? personGender ?? 'desk' : gender) : 'desk';
  const label = enabled ? name ?? (mode === 'gender' && gender === 'any' ? '男女' : mode === 'fixed' ? '＋' : '') : '';
  return <Pressable
    accessibilityRole={onSeat ? 'button' : undefined}
    accessibilityLabel={`${row + 1}行${col + 1}列、${enabled ? `${gender === 'any' ? 'どちらでも' : gender === 'man' ? '男' : '女'}の席${name ? `、${name}` : ''}${fixed ? '、固定' : ''}` : '席なし'}`}
    disabled={!onSeat || (mode === 'fixed' && !enabled)}
    onPress={() => onSeat?.(index)}
    style={({ pressed }) => [styles.seat, (col === 1 || col === 3) && styles.aisle, pressed && styles.pressed]}>
    <SeatArtwork enabled={enabled} color={color} monochrome={monochrome} />
    {label !== '' && <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.4}
        style={[styles.name, rotated && styles.rotated]}>{label}</Text>
    }
    {fixed && enabled && !monochrome && <Text style={styles.fixed}>●</Text>}
  </Pressable>;
});

const ALL_ROWS = Array.from({ length: ROWS }, (_, i) => i);
const ALL_COLUMNS = Array.from({ length: COLUMNS }, (_, i) => i);
export const SeatGrid = memo(function SeatGrid({ settings, mode, result, onSeat, rows = ALL_ROWS, columns = ALL_COLUMNS, appearance = 'screen' }: Props) {
  const people = useMemo(() => new Map(settings.people.map(p => [p.id, p])), [settings.people]);
  const colored = appearance === 'color' || mode === 'gender' || (mode !== 'layout' && settings.colored);
  return <View style={styles.grid}>
    {rows.map(row =>
      <View key={row} style={styles.row}>
        {columns.map(col => {
          // Legacy layout is column-major: eight seats per column.
          const index = col * ROWS + row;
          const seat = settings.seats[index];
          const id = mode === 'result' ? result?.[index] : seat.fixed;
          return <SeatCell key={index} index={index} enabled={seat.enabled} gender={seat.gender}
            personGender={id ? people.get(id)?.gender : undefined}
            fixed={!!seat.fixed} name={id ? people.get(id)?.name : undefined} colored={colored} monochrome={appearance === 'monochrome'}
            rotated={settings.rotated && mode === 'result'} mode={mode} onSeat={onSeat} />;
        })}
      </View>)}
    <Text style={styles.front}>教 卓</Text>
  </View>;
});

const styles = StyleSheet.create({
  grid: { flex: 1, minHeight: 0, width: '100%', gap: 3, padding: 5 },
  row: { flex: 1, flexDirection: 'row', gap: 4, minHeight: 0 },
  seat: { flex: 1, minWidth: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', padding: 3 },
  aisle: { marginRight: 12 },
  name: { fontFamily: 'Bokutachi', fontSize: 16, color: '#000', textAlign: 'center' },
  fixed: { position: 'absolute', top: 0, right: 2, fontSize: 8, color: '#44311d' },
  front: { textAlign: 'center', fontFamily: 'Kazesawa', fontSize: 17, paddingTop: 3, color: '#000' },
  rotated: { transform: [{ rotate: '180deg' }] },
  pressed: { opacity: 0.6 },
});
