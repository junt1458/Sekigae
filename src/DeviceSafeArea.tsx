import { createContext, useContext, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { Platform, UIManager, useWindowDimensions, View } from 'react-native';
import type { ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isRunningInExpoGo } from 'expo';
import { ReservedRegionsProvider, useReservedRegions } from 'react-native-reserved-regions';
import { contentInsets, Region } from './contentInsets';

const RegionsContext = createContext<readonly Region[] | null>(null);
export function useDeviceRegions() { return useContext(RegionsContext); }

function RegionsBridge({ children }: PropsWithChildren) {
  const regions = useReservedRegions();
  return <RegionsContext.Provider value={regions}>{children}</RegionsContext.Provider>;
}

export function DeviceRegionsProvider({ children }: PropsWithChildren) {
  // This additional Fabric view is not part of Expo Go. Keep Go and older
  // development builds usable with native safe areas + vertical rail insets.
  const available = Platform.OS !== 'web' && !isRunningInExpoGo() &&
    UIManager.getViewManagerConfig('ReservedRegionsView') != null;
  if (!available) return <View style={{ flex: 1, minHeight: 0 }}>{children}</View>;
  return <ReservedRegionsProvider style={{ flex: 1 }}>
    <RegionsBridge>{children}</RegionsBridge>
  </ReservedRegionsProvider>;
}

export function DeviceSafeArea({ children, style, edges = ['top', 'right', 'bottom', 'left'], ...props }:
  PropsWithChildren<ViewProps> & { edges?: readonly ('top' | 'right' | 'bottom' | 'left')[] }) {
  const safe = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const regions = useContext(RegionsContext);
  const [bounds, setBounds] = useState({ width, height });
  const insets = contentInsets(bounds.width, bounds.height, safe, regions ?? [], regions !== null);
  return <View {...props} onLayout={event => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setBounds(current => current.width === w && current.height === h ? current : { width: w, height: h });
    props.onLayout?.(event);
  }}
    style={[style, {
      paddingTop: edges.includes('top') ? insets.top : 0, paddingRight: edges.includes('right') ? insets.right : 0,
      paddingBottom: edges.includes('bottom') ? insets.bottom : 0, paddingLeft: edges.includes('left') ? insets.left : 0,
    }]}>{children}</View>;
}
