import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { REMOTE_PAGES } from './remotePages';

type Props = { page: keyof typeof REMOTE_PAGES };

export function RemotePage({ page }: Props) {
  const [revision, setRevision] = useState(0);
  const uri = REMOTE_PAGES[page];
  return <View style={styles.container}>
    <View style={styles.toolbar}>
      <Pressable accessibilityRole="link" style={styles.button} onPress={() => void Linking.openURL(uri)}>
        <Text style={styles.link}>ブラウザで開く</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={styles.button} onPress={() => setRevision(n => n + 1)}>
        <Text style={styles.link}>再読み込み</Text>
      </Pressable>
    </View>
    <iframe key={revision} src={uri} title={page === 'usage' ? '使い方のページ' : 'お知らせのページ'}
      style={{ flex: 1, minHeight: 0, width: '100%', border: 0 }}
      allow="fullscreen" referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation" />
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 0, backgroundColor: '#fff' },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  link: { fontFamily: 'BokutachinoGothic', color: '#1900ff', fontSize: 17 },
});
