import { useState } from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDeviceRegions } from './DeviceSafeArea';
import { homeVersionPosition } from './homeVersionPosition';

export function HomeVersion({ width, height }: { width: number; height: number }) {
  const safe = useSafeAreaInsets();
  const regions = useDeviceRegions();
  const [size, setSize] = useState({ width: 112, height: 28 });
  const position = homeVersionPosition(width, height, size.width, size.height, safe, regions,
    Platform.OS === 'ios' ? 132 : 32);
  return <Text testID="app-version" numberOfLines={1} onLayout={event => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setSize(current => current.width === w && current.height === h ? current : { width: w, height: h });
  }} style={[styles.version, position]}>Ver 2.0.0</Text>;
}

const styles = StyleSheet.create({
  version: { position: 'absolute', fontFamily: 'Kazesawa-Bold', fontSize: 18, color: '#000' },
});
