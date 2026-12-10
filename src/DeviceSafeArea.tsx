import { createContext, useContext } from 'react';
import type { PropsWithChildren } from 'react';
import { Platform, UIManager, useWindowDimensions, View } from 'react-native';
import type { ViewProps } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVerticalBarEdgeIOS } from 'expo-status-bar';
import { isRunningInExpoGo } from 'expo';
import { ReservedRegionsProvider, useReservedRegions } from 'react-native-reserved-regions';
import { contentInsets, Region } from './contentInsets';

const RegionsContext = createContext<readonly Region[]>([]);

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

export function DeviceSafeArea({ children, style, ...props }: PropsWithChildren<ViewProps>) {
  const safe = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const regions = useContext(RegionsContext);
  const rail = useVerticalBarEdgeIOS();
  const insets = contentInsets(width, height, safe, regions, rail);
  return <SafeAreaView {...props} edges={['top', 'right', 'bottom', 'left']}
    style={[style, {
      paddingTop: insets.top - safe.top, paddingRight: insets.right - safe.right,
      paddingBottom: insets.bottom - safe.bottom, paddingLeft: insets.left - safe.left,
    }]}>{children}</SafeAreaView>;
}
