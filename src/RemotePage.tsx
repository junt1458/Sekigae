import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { pageNavigation, REMOTE_PAGES } from './remotePages';

export type RemotePageProps = { page: keyof typeof REMOTE_PAGES };

export function RemotePage({ page }: RemotePageProps) {
  const webview = useRef<WebView<object>>(null);
  const [uri, setUri] = useState<string>(REMOTE_PAGES[page]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  function retry() {
    setFailed(false);
    setLoading(true);
    webview.current?.reload();
  }
  function openInside(url: string) {
    const navigation = pageNavigation(url);
    if (navigation.action === 'navigate') setUri(navigation.uri);
    else if (navigation.action === 'allow' && url !== 'about:blank') setUri(url);
  }
  return <View style={styles.container}>
    <View style={styles.toolbar}>
      <Text style={styles.host}>junki-t.net</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
        <Text style={styles.link}>再読み込み</Text>
      </Pressable>
    </View>
    <View style={styles.content}>
      <WebView<object> ref={webview} style={styles.webview}
        source={{ uri, headers: { 'Cache-Control': 'no-cache' } }}
        cacheEnabled={false} cacheMode="LOAD_NO_CACHE"
        // Handle every navigation ourselves. A restrictive originWhitelist
        // delegates unmatched URLs to Linking (Safari) before our handler.
        originWhitelist={['*']}
        mixedContentMode="never" allowsFullscreenVideo setSupportMultipleWindows={false}
        onOpenWindow={({ nativeEvent }) => openInside(nativeEvent.targetUrl)}
        onLoadStart={() => { setLoading(true); setFailed(false); }}
        onLoadEnd={() => setLoading(false)}
        onError={() => { setFailed(true); setLoading(false); }}
        onHttpError={({ nativeEvent }) => {
          if (nativeEvent.url === uri) { setFailed(true); setLoading(false); }
        }}
        onShouldStartLoadWithRequest={({ url, isTopFrame }) => {
          const navigation = pageNavigation(url, isTopFrame);
          if (navigation.action === 'navigate') setUri(navigation.uri);
          return navigation.action === 'allow';
        }}
      />
      {loading && !failed && <View pointerEvents="none" style={styles.loading}>
        <ActivityIndicator accessibilityLabel="ページを読み込み中" />
      </View>}
      {failed && <View style={styles.error}>
        <Text style={styles.message}>ページを読み込めませんでした。通信環境をご確認ください。</Text>
        <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
          <Text style={styles.link}>再試行</Text>
        </Pressable>
      </View>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 0, backgroundColor: '#fff' },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12 },
  host: { color: '#555', fontSize: 12 },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  link: { fontFamily: 'BokutachinoGothic', color: '#1900ff', fontSize: 17 },
  content: { flex: 1, minHeight: 0 },
  webview: { flex: 1 },
  loading: { position: 'absolute', top: 12, right: 12, padding: 8, backgroundColor: '#fff', borderRadius: 8 },
  error: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', padding: 24 },
  message: { fontSize: 17, textAlign: 'center', color: '#000' },
});
