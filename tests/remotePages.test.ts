import assert from 'node:assert/strict';
import test from 'node:test';
import { pageNavigation, REMOTE_PAGES } from '../src/remotePages';

test('旧版と同じサーバー・パスをHTTPSで参照する', () => {
  assert.equal(REMOTE_PAGES.usage, 'https://junki-t.net/SmartPhoneApps/SeatChange/usage.html');
  assert.equal(REMOTE_PAGES.info, 'https://junki-t.net/SmartPhoneApps/SeatChange/info.php');
});
test('HTTPSのリダイレクト・別ホスト・アンカー・子フレームはアプリ内で許可', () => {
  for (const url of [REMOTE_PAGES.usage, REMOTE_PAGES.info, `${REMOTE_PAGES.usage}#a1`,
    'https://www.junki-t.net/SmartPhoneApps/SeatChange/info.php', 'https://www.youtube.com/embed/test']) {
    assert.deepEqual(pageNavigation(url), { action: 'allow' });
    assert.deepEqual(pageNavigation(url, false), { action: 'allow' });
  }
});
test('旧サーバーへのHTTPリンクは同じURLのHTTPSへ切り替える', () => {
  assert.deepEqual(pageNavigation('http://junki-t.net/SmartPhoneApps/SeatChange/info.php'),
    { action: 'navigate', uri: REMOTE_PAGES.info });
  assert.deepEqual(pageNavigation('http://www.junki-t.net/page?x=1#anchor'),
    { action: 'navigate', uri: 'https://www.junki-t.net/page?x=1#anchor' });
});
test('カスタムスキーム・不正URLはOSに委譲せず拒否し、混在HTTPフレームも拒否', () => {
  for (const url of ['javascript:alert(1)', 'file:///private/data', 'intent://example',
    'tel:000', 'mailto:test@example.com', 'http://other.example.com/', 'invalid']) {
    assert.deepEqual(pageNavigation(url), { action: 'block' });
  }
  assert.deepEqual(pageNavigation('http://junki-t.net/page', false), { action: 'block' });
  assert.deepEqual(pageNavigation('about:blank'), { action: 'allow' });
});
