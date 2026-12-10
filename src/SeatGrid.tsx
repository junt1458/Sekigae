import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { memo, useMemo } from 'react';
import { COLUMNS, ROWS, Settings } from './model';
import { APP_IMAGES as images } from './images';

type Props = {
  settings: Settings;
  mode: 'layout' | 'gender' | 'fixed' | 'result';
  result?: (string | null)[] | null;
  onSeat?: (index: number) => void;
};
type CellProps = {
  index: number;
  enabled: boolean;
  gender: 'man' | 'woman';
  fixed: boolean;
  name: string | undefined;
  colored: boolean;
  rotated: boolean;
  mode: Props['mode'];
  onSeat?: Props['onSeat'];
};

// Primitive props + stable callback: changing one seat does not re-render
// the other 47 native images/text trees.
const SeatCell = memo(function SeatCell({ index, enabled, gender, fixed, name, colored, rotated, mode, onSeat }: CellProps) {
  const row = index % ROWS, col = Math.floor(index / ROWS);
  const image = !enabled ? images.empty : colored ? images[gender] : images.desk;
  const label = enabled ? name ?? (mode === 'fixed' ? '＋' : '') : '';
  return <Pressable
    accessibilityRole={onSeat ? 'button' : undefined}
    accessibilityLabel={`${row + 1}行${col + 1}列、${enabled ? `${gender === 'man' ? '男' : '女'}の席${name ? `、${name}` : ''}${fixed ? '、固定' : ''}` : '席なし'}`}
    disabled={!onSeat || (mode === 'fixed' && !enabled)}
    onPress={() => onSeat?.(index)}
    style={({ pressed }) => [styles.seat, (col === 1 || col === 3) && styles.aisle, pressed && styles.pressed]}>
    <View style={styles.image}>
      <Image source={image} resizeMode="stretch" fadeDuration={0} style={styles.deskImage} />
      <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.4}
        style={[styles.name, rotated && styles.rotated]}>{label}</Text>
      {fixed && enabled && <Text style={styles.fixed}>●</Text>}
    </View>
  </Pressable>;
});

export const SeatGrid = memo(function SeatGrid({ settings, mode, result, onSeat }: Props) {
  const people = useMemo(() => new Map(settings.people.map(p => [p.id, p])), [settings.people]);
  const colored = mode === 'gender' || (mode !== 'layout' && settings.colored);
  return <View style={styles.grid}>
    {Array.from({ length: ROWS }, (_, row) =>
      <View key={row} style={styles.row}>
        {Array.from({ length: COLUMNS }, (_, col) => {
          // Legacy layout is column-major: eight seats per column.
          const index = col * ROWS + row;
          const seat = settings.seats[index];
          const id = mode === 'result' ? result?.[index] : seat.fixed;
          return <SeatCell key={index} index={index} enabled={seat.enabled} gender={seat.gender}
            fixed={!!seat.fixed} name={id ? people.get(id)?.name : undefined} colored={colored}
            rotated={settings.rotated && mode === 'result'} mode={mode} onSeat={onSeat} />;
        })}
      </View>)}
    <Text style={styles.front}>教 卓</Text>
  </View>;
});

const styles = StyleSheet.create({
  grid: { flex: 1, minHeight: 0, width: '100%', gap: 3, padding: 5 },
  row: { flex: 1, flexDirection: 'row', gap: 4, minHeight: 0 },
  seat: { flex: 1, minWidth: 0, overflow: 'hidden' },
  aisle: { marginRight: 12 },
  image: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', padding: 3, overflow: 'hidden' },
  deskImage: { position: 'absolute', width: '100%', height: '100%', top: 0, left: 0 },
  name: { fontFamily: 'Bokutachi', fontSize: 16, color: '#000', textAlign: 'center' },
  fixed: { position: 'absolute', top: 0, right: 2, fontSize: 8, color: '#44311d' },
  front: { textAlign: 'center', fontFamily: 'Kazesawa', fontSize: 17, paddingTop: 3 },
  rotated: { transform: [{ rotate: '180deg' }] },
  pressed: { opacity: 0.6 },
});
