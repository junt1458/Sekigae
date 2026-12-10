# ストア用スクリーンショット（macOS）

既存の[Google Play掲載](https://play.google.com/store/apps/details?id=net.junki_t.sekigae&hl=ja)・
[App Store掲載](https://apps.apple.com/gw/app/id1092917020)と同じ、
**横向き・背景込み・端末フレームや宣伝文なしのネイティブ画面**を自動撮影します。
Web版の画像や、引き伸ばした画像は提出用に使いません。

## 対象解像度

仕様確認日：2026-12-10。設定の正本は `profiles.json` です。

| プロファイル | 横×縦(px) | 用途 |
| --- | --- | --- |
| `iphone-medium` | 2622×1206 | Dynamic Island中サイズの必須枠 |
| `iphone-large` | 2868×1320 | 大サイズ枠（旧6.5インチ枠の代わり） |
| `ipad-13` | 2752×2064 | iPad対応アプリの13インチ必須枠 |
| `iphone-duo-outer` | 2034×1398 | Duo外画面・閉状態（手動切替確認） |
| `iphone-duo-inner` | 2853×2007 | Duo内画面・開状態（手動切替確認） |
| `android-phone` | 1920×1080 | スマートフォン |
| `android-tablet-7` | 1920×1080 | 7インチタブレット |
| `android-tablet-10` | 2560×1440 | 10インチタブレット |

- Appleの「受理可能な代替寸法すべて」を重複撮影するものではありません。
  必須の提出枠をカバーする寸法を選び、小さい旧端末用の枠はApp Store Connectの自動縮小を利用します。
  旧4インチ等、現行アプリを動かせないOSの端末を無理に撮影しません。
- Androidには単一の必須解像度はありません。スマホ・7インチ・10インチを個別撮影し、
  16:9、短辺1080px以上、各8枚でおすすめ掲載向けの寸法・枚数条件にも合わせます。
  タブレットは画素数だけでなくdensityも設定し、実際の論理画面サイズを変えます。
- iPadも既存掲載の構図に合わせて横向きです。縦横の両方を提出する義務はありません。
- **iPhone Duoも既定の撮影リストに含めます。** 公式仕様では2027年4月からiOS 27.1 SDK以降の提出に
  外画面2034×1398・内画面2853×2007（横）が必要になります。
  開閉操作だけは手動です。Duo対応Xcode／ランタイムを用意してください。
  スクリプトが専用Simulatorを開いて停止するので、指定された開閉状態・横向きへ切り替え、
  ターミナルでEnterを押してください。実際の画面寸法を確認してから同じ8画面を撮影します。
  寸法が違う場合は再び切替を依頼して停止します。`q` またはCtrl+Cで中止できます。
  通常iPhoneの画像をDuoサイズに変形して代用してはいけません。
- 仕様は変更されるため、公開前に必ず公式要件とApp Store Connect / Play Consoleの実際の枠を照合します。
  Wear OS・TV・XR・Mac用は、このアプリの配信対象ではないため対象外です。

公式資料：
[Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) /
[Google](https://support.google.com/googleplay/android-developer/answer/9866151?hl=ja)

## Macの準備

1. Node.js 22、npm、Xcode（Command Line Toolsを含む）を用意し、`npm ci` を実行します。
2. XcodeのSettings > ComponentsからiOSシミュレータランタイムを入れます。
   既定ではiPhone 16 Pro、iPhone 16 Pro Max、iPad Pro 13-inch (M4)のデバイスタイプを使います。
   `xcrun simctl list devicetypes` で確認できます。
3. [Maestro CLI](https://docs.maestro.dev/maestro-cli/how-to-install-maestro)とJavaを公式手順で導入し、
   `maestro --version` が実行できる状態にします。
   `--test-output-dir` と `setOrientation` をサポートする現行CLIを使ってください。
4. Android StudioでSDK Platform Tools、Emulator、Command-line Tools (latest)、
   API 36のGoogle APIsシステムイメージを入れます。
   Apple Siliconは `arm64-v8a`、Intel Macは `x86_64` です。
   SDKの場所を変えた場合は `ANDROID_HOME` を設定します
   （既定：`~/Library/Android/sdk`）。

必要ならSDK付属のコマンドでシステムイメージを入れられます：

```sh
# Apple Silicon。Intel Macでは末尾を x86_64 に変更
"$HOME/Library/Android/sdk/cmdline-tools/latest/bin/sdkmanager" \
  "platform-tools" "emulator" "system-images;android-36;google_apis;arm64-v8a"
```

## ビルド

撮影コマンドに渡すのは、Metro不要の**Releaseのシミュレータ用 `.app`**と
**Releaseのエミュレータ用 `.apk`**です。Expo Go・IPA・AABでは撮影できません。
ネイティブ生成物がない場合は、既存の変更がないことを確認してから `npx expo prebuild` を実行します。
`--clean` は不要です。

iOSは、例えば `npx expo run:ios --configuration Release` でシミュレータ向けにビルドします。
XcodeのReport Navigator / Productsから、生成したRelease-iphonesimulatorの `.app` のパスを確認してください。
Xcodeからビルドする場合もDestinationを「Any iOS Simulator Device」にし、
撮影するMacのアーキテクチャに対応したReleaseの `.app` を使います。

Androidはリポジトリルートで以下を実行できます：

```sh
./android/gradlew -p android assembleRelease
```

APKの標準出力先は `android/app/build/outputs/apk/release/app-release.apk` です。
ExpoのローカルReleaseは開発用署名になっている場合がありますが、**使い捨てエミュレータでの撮影専用**なら構いません。
このAPKをストア提出用や旧版の更新確認に流用しないでください。
撮影のために本番署名鍵をコピーしたり、新しい本番鍵を生成したりする必要はありません。

## 実行

リポジトリルートから実行します。

```sh
# 環境変更なしで対象一覧を表示（Linuxでも可）
npm run screenshots -- --list

# 全OS・全8プロファイル（Duoでは手動切替の確認待ち）
npm run screenshots -- --os all \
  --ios-app "/absolute/path/to/席替え.app" \
  --android-apk android/app/build/outputs/apk/release/app-release.apk

# OS別
npm run screenshots -- --os ios --ios-app "/absolute/path/to/席替え.app"
npm run screenshots -- --os android \
  --android-apk android/app/build/outputs/apk/release/app-release.apk

# 一つだけ撮り直す
npm run screenshots -- --profile ipad-13 --ios-app "/absolute/path/to/席替え.app"

# Duoだけ撮影（外・内それぞれ切替後にEnterで確認）
npm run screenshots -- --profile iphone-duo-outer --profile iphone-duo-inner \
  --ios-app "/absolute/path/to/席替え.app"
```

`--profile` は複数回指定できます。`--dry-run` は選択対象の一覧だけを表示します。
iOSはインストール済みの最新ランタイムを既定で使い、必要なら
`--ios-runtime com.apple.CoreSimulator.SimRuntime.iOS-...` で明示します。
Androidは `--android-image "system-images;android-36;google_apis;arm64-v8a"` で変更可能です。
DuoのSimulatorタイプは既定で `iPhone Duo` を使います。実際のXcodeで名前が異なる場合は
`xcrun simctl list devicetypes` で確認し、`--duo-device-type "<実際の名前または識別子>"` を指定します。
タイプやランタイムが未導入の場合はエラーとし、Duoを黙って省略しません。
Duoを含む実撮影は対話端末が必要です。CI等で通常端末だけ撮る場合は `--profile` で明示してください。
実行時にSDKやランタイムを自動ダウンロードすることはありません。
端末タイプを別名／別世代に変更したら `profiles.json` の寸法も実機仕様と照合してください。

## 構図・データ

各サイズについて `store.yaml` が同じ操作を行い、次の8枚を撮影します。

1. タイトル
2. 人数設定（男20人・女20人）
3. 席の配置（40人）
4. 男女設定
5. 名前設定（個人情報のない番号表記）
6. 固定席（1行1列に男1番を固定）
7. 抽選結果（既存掲載に近い単色）
8. 写真保存の構図選択とプレビュー

旧iOS版の4枚目にあった「保存方法選択」は、3種類の構図をプレビューで選べる画面として撮影します。
OSの写真権限ダイアログや共有先一覧は撮影せず、画像保存・共有のボタンを結果画面に含めます。
保存プレビューには3種類の構図と、画面の設定とは独立したカラー／白黒の選択が表示されます。
抽選は通常どおりランダムです。人数と固定席、構図は同じですが、各端末の番号配置の完全一致は保証しません。
固定秒数で描画を待つのではなく、画面要素の表示・アニメーション終了を待ちます。

## 出力と安全性

出力は `store-screenshots/<実行ID>/<OS>/<プロファイル>/01-home.png` 等です。
全64枚が成功した実行には `COMPLETE` ができます。
一部のプロファイルだけを指定した場合は、その選択分すべての成功を意味します。
`manifest.json` に実際の寸法と対象プロファイルを記録します。

- 寸法不一致・撮影漏れ・透過ピクセル・未対応PNG形式は失敗にします。
- 不透明なアルファチャンネルだけを可逆的に除去してRGB PNGにします。
  色管理情報は保持し、JPEG再圧縮・リサイズ・クロップはしません。
- `raw/` はMaestroの原画像・ログです。**提出にはプロファイル直下の検証済みPNGだけ**を使います。
  Duoの `posture-check.png` は切替確認用の画像であり、提出対象ではありません。
- 毎回 `SekigaeShots-...` という新品のシミュレータ／隔離AVDを作成します。
  データ初期化はこれらに限定され、既存の仮想端末・実機・旧アプリの保存領域には接続しません。
- 終了時は作成した端末だけ停止します。失敗調査用にシミュレータとAVDを残すため、
  ディスク容量に注意してください。iOSは `simctl list devices` で該当する
  `SekigaeShots-...` のUUIDを確認後、`xcrun simctl delete <そのUUID>` で削除できます。
  Androidの隔離AVDは当該プロファイルの `avd/` 内にあります。
- 出力はGit対象外です。ストアへのアップロード・公開は行いません。
- この自動化はLinux上の単体テストでは検証できますが、実際の撮影にはMac上での動作確認が必要です。
  提出前に全画像を目視し、席・文字・操作ボタンの欠け、向き、OSの不要な通知がないことを確認してください。
