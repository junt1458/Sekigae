import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { homeArtworkLayout } from './homeArtworkLayout';
import artwork from './titleArtwork.json';

export function HomeTitle({ width, height }: { width: number; height: number }) {
  const { fontSize, ...frame } = homeArtworkLayout(width, height);
  const scale = Math.min(fontSize / artwork.unitsPerEm, frame.width / artwork.width, frame.height / artwork.height);
  return <View pointerEvents="none" accessible accessibilityLabel={artwork.text}
    testID="home-blackboard-title" style={[styles.frame, frame]}>
    <Svg testID="home-title-artwork" accessible={false}
      width={artwork.width * scale} height={artwork.height * scale}
      viewBox={`${artwork.x} ${artwork.y} ${artwork.width} ${artwork.height}`} preserveAspectRatio="xMidYMid meet">
      {artwork.paths.map((path, index) => <Path key={index} d={path} fill="#f8f8f0" />)}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
