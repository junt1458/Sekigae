import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

// The original PNGs use an embedded ICC profile. These are their colors
// converted to sRGB, not the raw (profile-dependent) PNG channel values.
export const SEAT_COLORS = {
  desk: '#e7a300',
  man: '#0c9ee6',
  woman: '#e76b76',
  cross: '#e82100',
} as const;

type Props = { enabled: boolean; color: 'desk' | 'man' | 'woman'; monochrome?: boolean };

// Traced from the original 360×480 PNG color boundaries (2px source-space
// tolerance for the cross), including the small chamfered white corners.
const OUTLINE = 'M4 0L355 0L360 5L360 469L353 476L346 479L13 479L6 476L0 470L0 4Z';
const CROSS = 'M345 1L355 1L359 5L359 15L191 241L351 457L351 467L347 471L337 471L332 466L178 257L22 468L17 473L7 473L3 469L3 459L166 242L166 238L5 21L3 8L7 4L17 4L21 8L180 223Z';

// Direct native vector primitives, not SvgUri / SvgXml / <Image>.
// No asset resolution, file/network reads, decoding or onLoad callback is
// involved when 48 seats first mount or change color.
export const SeatArtwork = memo(function SeatArtwork({ enabled, color, monochrome = false }: Props) {
  return <Svg testID="seat-artwork" width="100%" height="100%" viewBox="0 0 360 480" preserveAspectRatio="none"
    pointerEvents="none" accessible={false} style={styles.artwork}>
    <Rect width={360} height={480} fill="#fff" />
    {monochrome ? (
      enabled && <Rect testID="monochrome-seat-outline" x={4} y={4} width={352} height={472}
        fill="#fff" stroke="#000" strokeWidth={4} />
    ) : <>
      <Path d={OUTLINE} fill={SEAT_COLORS[enabled ? color : 'desk']} />
      <Path d={CROSS} fill={SEAT_COLORS.cross} opacity={enabled ? 0 : 1} />
    </>}
  </Svg>;
});

const styles = StyleSheet.create({
  artwork: { position: 'absolute', top: 0, left: 0 },
});
