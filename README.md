# 席替え — iOS / Android 共通版

React Native + Expo SDK 58 + TypeScriptによる共通実装です。
`feature/cross-platform` は空の独立ブランチから作成しています。
元のネイティブコードは `old/ios-native-swift` / `old/android-native-java` に残しています。

## 起動

Node.js 22（`.mise.toml` あり）を使用します。

```sh
npm ci
npm start
```

SDK 58対応のExpo GoでQRコードを開けます。SDK不一致の表示が残る場合は、
Metroを終了して `npx expo start --clear --go` で起動し直してください。
旧版データ移行は独自ネイティブモジュールを使うため、Expo Goでは実行せず、
ネイティブビルドでのみ有効になります。画像保存・共有も実機で確認してください。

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
- 旧Swift版のUserDefaults / Java版のSharedPreferencesからの初回起動時の自動移行に対応しています。
- 旧HTTPの使い方・お知らせページは読み込まず、オフラインの案内に置き換えています。
- 旧版の画像保存時の「引き伸ばす・中央に寄せる・結果画面と同じ」の選択は、
  現在は白背景の席表PNGに統一しています。
- Webは画面確認用です。写真保存・共有はネイティブ専用です。

## 旧版からの自動移行

共通版の保存データがない場合、初回起動時にローカルExpoモジュール
`modules/legacy-storage` が旧保存領域を読み取り、検証後AsyncStorageへ変換・保存します。
移行した設定は起動時に自動反映され、「前回のデータを読み込む」でも読み込めます。
共通版のデータがすでにある場合は、旧版で上書きしません。

| データ | iOS | Android |
| --- | --- | --- |
| 人数・名前・男女・席配置 | 対応 | 対応 |
| 名前の回転 | `RL` | `rotateLabel` |
| 色分け | 旧版は保存しないためON | `colorLabel` |
| 前回の席 | `B_D`に保存されている範囲 | `Before_Data` |
| 固定席 | 旧版が永続保存していないため復元不可 | 同左 |

- iOSは同じbundle identifierのUserDefaults永続ドメインの `Max / Man / Woman / Status / M_W / P_D / B_D / RL` を参照。
- Androidは `Sekigae_Data` SharedPreferencesを参照。順不同のStringSetは先頭の添字から復元します。
- iOSの右から列順、Androidの2列ペア順の席番号を、共通版の座標に変換します。
- 人物の通し番号を新しいIDへ対応付け、人数変更で存在しなくなった人物の前回情報は除外します。
- 前回結果が完全な配置として保存されていれば結果としても復元します。旧Swift版は抽選後に
  `B_D` を更新していないため、保存されていなかった結果を復元することはできません。
- 旧版は両OSとも固定用 `Seat_Data` を保存せず、人物の `SeatNumber` も `-1` として保存していました。
  前回結果を固定席と誤認しないよう、固定席は解除状態で引き継ぎます。
- 読取・変換・保存に失敗した場合は完了記録を付けず、画面の「移行を再試行」または次回起動で再試行できます。
- 移行のために旧保存領域を書き換えたり削除したりしません。共通版の「データ削除」は
  共通版データを削除し、旧データを再移行しない記録を残します（旧領域のコピー自体は残ります）。
- Expo Goでは移行せず、移行完了記録も付けません。Goは旧アプリとは別の保存領域なので、
  旧データへのアクセスもできません。Webにも旧版データはありません。

### 更新インストール条件と実機確認

**旧アプリはアンインストールせずに更新してください。** アンインストール／データ消去すると
元の保存領域は失われ、通常の更新移行はできません。

Android：

1. package `net.junki_t.sekigae` を変更しないでください。
2. EAS / ローカルのリリース署名に旧版のkeystoreとaliasを設定してください。
   `npx eas-cli credentials --platform android` で既存keystoreを登録・選択できます。
   新しい署名を生成したAPKや通常のdebug署名では、旧リリース版を上書きできません。
3. Google Play App Signing利用時はインストール済みアプリの**アプリ署名鍵**との互換性が必要です。
   アップロード鍵で署名したサイドロードAPKは同一署名とは限りません。Play経由のテスト配信も検討してください。
4. `versionCode` はリポジトリ上の旧版（1）より大きい2にしています。
   実際の配信済みversionCodeがこれ以上なら、それより大きく設定してください。
5. 同じ署名のAPKを作り、旧版にデータを保存した端末へ `adb install -r <apkのパス>` で更新します。
   EASを使う場合は `npx eas-cli build --platform android --profile preview` でAPKを作成できます。

iOS：

1. bundle identifier `net.junki-t.SekigaeApp` と既存アプリのTeam / 署名・プロビジョニングを維持してください。
2. buildNumberはリポジトリ上の旧版（4）に対して5にしています。実際の配信版より大きくしてください。
3. 旧版のデータがある端末にTestFlight等で更新し、初回起動で人数・名前・席の座標を確認してください。

両OSとも、移行→アプリ再起動→再読込→新しい抽選の保存→再起動→削除→再起動の順に確認し、
重複移行・新データの上書き・削除データの復活がないことを確認してください。
SDK 58がサポートしない古いOSの端末には、この共通版への更新自体ができません。

## 検証

```sh
npm run typecheck
npm test
npx expo install --check
npm run check:native-modules
npx expo export --platform all
npx playwright install --with-deps chromium
npm run test:e2e
```

CIでも型チェック、抽選・保存形式・旧版移行のテスト、ネイティブモジュールの登録確認、全プラットフォームのbundle生成、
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
（SDK 58更新時点: moderate 3件。実行時点の詳細は `npm audit` で確認してください）。
互換性を壊す `npm audit fix --force` は適用していません。
SDK互換性チェック・Expo Doctorは通過していますが、公開前にはSDK更新も含めて再評価してください。

## 参照元

- iOS: `origin/old/ios-native-swift`
- Android: `git@github.com:junt1458/SekigaeforAndroid.git`
  （参照時HEAD: `26f07a2b10750fe503616ecfaab591ed16e55020`）
- Androidの `app/src/main` は `origin/old/android-native-java` と一致することを確認済み。

既存アセットの権利・配布条件は旧版のものを引き継ぎます。ストア公開前に再確認してください。
