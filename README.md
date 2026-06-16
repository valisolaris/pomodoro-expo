<div align="center">

# 🍅 pomodoro-expo

**集中と休憩のリズムを刻む、シンプルで美しいポモドーロタイマー。**
Expo(React Native + TypeScript)製。iPhone の **Expo Go** で動かせます。

![Expo SDK](https://img.shields.io/badge/Expo%20SDK-54-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.81-61DAFB?logo=react&logoColor=black)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Platform](https://img.shields.io/badge/iOS-Expo%20Go-000000?logo=apple&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-22c55e)

<img src="assets/screenshots/hero.png" alt="pomodoro-expo のスクリーンショット" width="820">

</div>

---

## ✨ 特長

- ⏱️ **時計型プログレスリング** — 残り時間を満ち欠けで一目に。12時起点・時計回りに減ります。
- 🔁 **作業 / 休憩サイクル** — プリセットのステップを `repeatCount` 周ぶん自動で消化。`作業 → 休憩` を切れ目なく遷移します。
- 🗂️ **プリセットの作成・編集** — タスク名・ステップ(作業/休憩・秒数)・繰り返し回数を編集。上限や空入力はバリデーションでガード。
- 💾 **端末に保存** — `AsyncStorage` で永続化。アプリを閉じても、再起動しても設定と選択が残ります(壊れ/未保存は既定値へフォールバック)。
- 🔊 **効果音 & 📳 バイブ** — ステップ遷移・全完了・残り5秒のカウントダウンを、音と触覚でお知らせ。
- 💡 **実行中は画面が消えない** — 計時中だけ keep-awake で常時点灯。一時停止・離脱で自動解除。
- ⚡ **画面フラッシュ(視覚通知)** — 遷移・完了の瞬間に画面をひと光り。音を出せない場面でも気づけます。
- 🎯 **時刻ずれに強い計時** — 絶対時刻(`Date.now`)基準。バックグラウンド復帰後もズレず、過去のアラームを連発しません。

## 📱 スクリーンショット

<div align="center">
<table>
<tr>
<td align="center"><img src="assets/screenshots/timer-work.png" width="240"><br><b>作業中</b> 🍅</td>
<td align="center"><img src="assets/screenshots/timer-break.png" width="240"><br><b>休憩中</b> ☕</td>
<td align="center"><img src="assets/screenshots/presets.png" width="240"><br><b>プリセット一覧</b> 📋</td>
</tr>
</table>

<sub>※ 画像は実装コードの配色・レイアウト・文言を再現したモックアップです(`gen-screenshots.js` で生成)。</sub>
</div>

## 🛠️ 技術スタック

| 領域 | 採用 |
|------|------|
| フレームワーク | **Expo SDK 54** / React Native 0.81 / React 19 |
| 言語 | **TypeScript** |
| 画面遷移 | React Navigation(native-stack) |
| 描画 | react-native-svg(プログレスリング) |
| 音・触覚 | expo-audio / expo-haptics |
| 常時点灯 | expo-keep-awake |
| 永続化 | @react-native-async-storage/async-storage |

> [!IMPORTANT]
> このプロジェクトは **Expo SDK 54 に固定**しています。iPhone の Expo Go が対応する SDK に合わせるためで、勝手に上げると実機で `requires a newer version of Expo Go` になります。SDK を上げる場合は、先に端末側 Expo Go の対応 SDK を確認してください。

## 🚀 実機(Expo Go)で動かす

```bash
# 1. 依存をインストール
npm install

# 2. 開発サーバーを起動(別ネットワークの iPhone でも繋がる tunnel)
npx expo start --tunnel
```

3. 📷 表示された QR を **iPhone 標準のカメラ**アプリで読み取り、Expo Go で開く。
   - 非対話起動などで QR が出ないときは、同梱の `node gen-qr.js` で `expo-qr.png` を生成して読み取れます。
   - 同じ Wi-Fi 上なら tunnel の代わりに LAN モード(`npx expo start`)でも可。

> 💡 App Store 配布やスタンドアロン化は対象外です。**実機での見え方・操作確認**に焦点を当てています(無料・Mac 不要)。

## 🗺️ ロードマップ / 実装状況

- [x] **D-1** 既定プリセットの選択と、作業/休憩サイクルの周回(自動遷移・周回/種別表示)
- [x] **D-2** プリセットの新規作成 / 編集(タスク名・ステップ・繰り返し、一覧+編集画面、バリデーション)
- [x] **D-3** 端末保存(AsyncStorage、再起動後も復元)
- [x] **D-4** 仕上げ(進行リング・タスク名表示・効果音/バイブ・配色トークン化・常時点灯・画面フラッシュ・時刻ずれ補正)

機能面の移植は完了しています 🎉(任意の発展案として「リングの滑らかアニメ化」のみ未着手)。

## 📝 背景

Android ネイティブ版(Kotlin + Jetpack Compose)のポモドーロタイマーを、**無料・Mac なし**で iPhone 実機に映して確認するために Expo で作り直したものです。プリセット/ステップ/繰り返しのデータモデルや既定プリセット(「ポモドーロ」= 作業25分 → 休憩5分 を4周)は Android 版に準拠しています。

## 📄 ライセンス

[MIT](LICENSE)

---

<div align="center">
<sub>🍅 Happy focusing!</sub>
</div>
