import { StyleSheet, Text, View } from 'react-native';
import { homeArtworkLayout } from './homeArtworkLayout';

export function HomeTitle({ width, height }: { width: number; height: number }) {
  const { fontSize, lineHeight, ...frame } = homeArtworkLayout(width, height);
  return <View pointerEvents="none" testID="home-blackboard-title" style={[styles.frame, frame]}>
    <Text testID="home-title-text" numberOfLines={1} style={[styles.title, { fontSize, lineHeight }]}>席替え</Text>
  </View>;
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Bokutachi', fontWeight: '400', color: '#f8f8f0', textAlign: 'center',
    textShadowColor: 'rgba(255,255,255,0.35)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 0.5 },
});
