import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLUMNS, ROWS, Settings } from './model';

type Props = {
  settings: Settings;
  mode: 'layout' | 'gender' | 'fixed' | 'result';
  result?: (string | null)[] | null;
  onSeat?: (index: number) => void;
};
const images = {
  desk: require('../assets/desk.png'),
  man: require('../assets/man.png'),
  woman: require('../assets/woman.png'),
  empty: require('../assets/nodesk.png'),
};

export function SeatGrid({ settings, mode, result, onSeat }: Props) {
  return <View style={styles.grid}>
    {Array.from({ length: ROWS }, (_, row) =>
      <View key={row} style={styles.row}>
        {Array.from({ length: COLUMNS }, (_, col) => {
          // Legacy layout is column-major: eight seats per column.
          const index = col * ROWS + row;
          const seat = settings.seats[index];
          const id = mode === 'result' ? result?.[index] : seat.fixed;
          const person = settings.people.find(p => p.id === id);
          const colored = mode === 'gender' || (mode !== 'layout' && settings.colored);
          const image = !seat.enabled ? images.empty : colored ? images[seat.gender] : images.desk;
          const label = seat.enabled ? person?.name ?? (mode === 'fixed' ? '＋' : '') : '';
          return <Pressable key={index}
            accessibilityRole={onSeat ? 'button' : undefined}
            accessibilityLabel={`${row + 1}行${col + 1}列、${seat.enabled ? `${seat.gender === 'man' ? '男' : '女'}の席${person ? `、${person.name}` : ''}${seat.fixed ? '、固定' : ''}` : '席なし'}`}
            disabled={!onSeat || (mode === 'fixed' && !seat.enabled)}
            onPress={() => onSeat?.(index)}
            style={({ pressed }) => [styles.seat, (col === 1 || col === 3) && styles.aisle, pressed && styles.pressed]}>
            <View style={styles.image}>
              <Image source={image} resizeMode="stretch" style={styles.deskImage} />
              <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.4}
                style={[styles.name, settings.rotated && mode === 'result' && styles.rotated]}>
                {label}
              </Text>
              {seat.fixed && seat.enabled && <Text style={styles.fixed}>●</Text>}
            </View>
          </Pressable>;
        })}
      </View>)}
    <Text style={styles.front}>教 卓</Text>
  </View>;
}

const styles = StyleSheet.create({
  grid: { flex: 1, minHeight: 248, width: '100%', gap: 3, padding: 5 },
  row: { flex: 1, flexDirection: 'row', gap: 4, minHeight: 24 },
  seat: { flex: 1, minWidth: 0 },
  aisle: { marginRight: 12 },
  image: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 3 },
  deskImage: { position: 'absolute', width: '100%', height: '100%', top: 0, left: 0 },
  name: { fontFamily: 'Bokutachi', fontSize: 16, color: '#000', textAlign: 'center' },
  fixed: { position: 'absolute', top: 0, right: 2, fontSize: 8, color: '#44311d' },
  front: { textAlign: 'center', fontFamily: 'Kazesawa', fontSize: 17, paddingTop: 3 },
  rotated: { transform: [{ rotate: '180deg' }] },
  pressed: { opacity: 0.6 },
});
