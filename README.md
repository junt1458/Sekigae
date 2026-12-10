# 席替え — iOS / Android 共通版

React Native + Expo SDK 55 + TypeScriptによる共通実装です。
`feature/cross-platform` は空の独立ブランチから作成しています。
元のネイティブコードは `old/ios-native-swift` / `old/android-native-java` に残しています。

## 起動

Node.js 22（`.mise.toml` あり）を使用します。

```sh
npm ci
npm start
```

Expo Goの対応バージョン、またはdevelopment buildでQRコードを開きます。
画像保存・共有はiOS / Android上で確認してください。

```sh
npm run android  # Android SDK / Java / エミュレータまたはUSB実機が必要
npm run ios      # macOS / Xcode / CocoaPodsが必要
npm run web      # ブラウザで画面を確認
```

ネイティブプロジェクトはExpo Prebuildで生成するため、`ios/` / `android/` は管理しません。
EAS Buildを使う場合：

```sh
npx eas-cli build --platform all --profile preview
```

Expoアカウントへのログイン・プロジェクト紐付け、Apple / Googleの署名設定は別途必要です。
`app.json` のiOS bundle identifierは旧Xcodeプロジェクトの `net.junki-t.SekigaeApp` を引き継いでいます。
Androidのpackageは旧版の `net.junki_t.sekigae` を引き継いでいます。

## 対応機能

- 合計1〜48人の人数設定
- 6列×8行、2列ずつ通路のある席配置
- 使用する席・男女配置の変更と人数チェック
- 名前の設定、席固定・解除
- 男女別の色分け、名前の180度回転
- 男女・固定条件を守る抽選と再抽選
- 前回と同じ席の回避（成立可能な場合。固定席は対象外）
- 端末内への設定・結果保存、読込、確認付き削除
- 結果のPNG保存・OSの共有シート
- Androidの戻るボタン、Safe Area、キーボード回避
- Flexboxによる縦横画面・タブレット対応

従来の教室背景・机画像・Kazesawa / ぼくたちのゴシックを再利用し、
iOS版の青い文字ボタンを基準に見た目を統一しています。
横幅700以上では席と操作を横並び、それ未満では縦並びにします。
小さい画面ではスクロールでき、席の座標・人数は画面回転で変化しません。

## 保存仕様・旧版との差分

- 「データを保存」を押した場合のみ保存します。再抽選だけでは上書きしません。
- 保存した結果を次回の「前回の席」として利用します。
- 固定席は設定とともに保存します。
- 旧Swift版のUserDefaults / Java版のSharedPreferencesの自動移行は未対応です。
- 旧HTTPの使い方・お知らせページは読み込まず、オフラインの案内に置き換えています。
- 旧版の画像保存時の「引き伸ばす・中央に寄せる・結果画面と同じ」の選択は、
  現在は白背景の席表PNGに統一しています。
- Webは画面確認用です。写真保存・共有はネイティブ専用です。

## 検証

```sh
npm run typecheck
npm test
npx expo install --check
npx expo export --platform all
npx playwright install --with-deps chromium
npm run test:e2e
```

CIでも型チェック、抽選・保存形式のテスト、全プラットフォームのbundle生成、
ブラウザ上のスマートフォン縦横・タブレット3サイズでの操作テストを行います。
実機では以下を確認してください：

1. iPhone / Androidで人数→席配置→男女設定→名前・固定→抽選まで操作。
2. 縦横回転、タブレット、名前入力時のキーボード、Androidの戻るボタン。
3. 保存後アプリを終了し、再起動して「前回のデータを読み込む」。
4. 写真保存の権限許可・拒否、写真アプリのPNG、共有シート。
5. 固定席、全員同性、1人、48人、長い名前、空席を含む配置。

Linux上のbundle生成は、Xcode / Gradleでのネイティブビルドや実機確認の代わりではありません。

### 依存関係の注意

`npm audit` はExpo / React Nativeの開発ツールに由来する警告を報告します
（実装時点: moderate 16件・high 3件、glob / minimatch / Zodとその依存元）。
互換性を壊す `npm audit fix --force` は適用していません。
SDK互換性チェック・Expo Doctorは通過していますが、公開前にはSDK更新も含めて再評価してください。

## 参照元

- iOS: `origin/old/ios-native-swift`
- Android: `git@github.com:junt1458/SekigaeforAndroid.git`
  （参照時HEAD: `26f07a2b10750fe503616ecfaab591ed16e55020`）
- Androidの `app/src/main` は `origin/old/android-native-java` と一致することを確認済み。

既存アセットの権利・配布条件は旧版のものを引き継ぎます。ストア公開前に再確認してください。
