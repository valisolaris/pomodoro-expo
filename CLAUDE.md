# pomodoro-expo — プロジェクト引き継ぎ / 作業方針

このリポジトリは Expo(React Native + TypeScript)製のポモドーロタイマー。
別に存在する Android ネイティブ版(`C:\Users\user\AndroidStudioProjects\mypomodolotimer`、
Kotlin + Jetpack Compose)を、**無料・Macなし・$99なし**で iPhone 実機の Expo Go に映すために
作り直している。App Store 配布やスタンドアロン化は対象外。あくまで実機での見え方・操作の確認用。

## いまの状況(2026-06-14 時点)
- 最小のタイマー画面(`App.tsx` 1枚: 25:00 / スタート・一時停止・リセット)が **iPhone 実機で動作確認済み**。
- 次の作業は **D-1: 既定プリセットを選んで作業/休憩サイクルが回る**(下記ロードマップ参照)。

## 重要な制約: Expo SDK は 54 に固定する
- iPhone の Expo Go の対応 SDK が **54**。`create-expo-app@latest` は最新 SDK(SDK 56)を入れてしまい、
  実機で "requires a newer version of Expo Go" エラーになる。そのため本プロジェクトは **SDK 54 に固定済み**。
- **SDK を勝手に上げない**。上げる場合は iPhone 側 Expo Go の対応 SDK を先に確認すること。
- 固定し直す手順: `npm install expo@~54.0.0` → `npx expo install --fix`(react/react-native 等を 54 対応版へ整合)。
- 現在の主要バージョン: expo 54 / react 19.1.0 / react-native 0.81.5 / expo-status-bar ~3.0.9 / typescript ~5.9.2。

## 実機で動かす手順(tunnel + QR)
1. `npx expo start --tunnel`(iPhone が別ネットでも繋がる。`@expo/ngrok` はローカル導入済み)。
2. **非対話で起動すると QR / exp:// URL が標準出力に出ない**。回避策として同梱の `node gen-qr.js` を実行する。
   - これは ngrok のローカル API `http://localhost:4040/api/tunnels` から公開URLを取得し、`exp://` に変換して
     QR を `expo-qr.png` に出力する。生成後、その PNG を開いて画面に表示する。
3. iPhone 標準の**カメラ**アプリで `expo-qr.png` を読む(iOS は Expo Go 内スキャナ不可)。
4. トンネル URL はサーバー稼働中のみ有効。再起動で変わりうるので、その都度 `gen-qr.js` で作り直す。

## ハマりどころ
- Windows で `npm install` が `EIDLETIMEOUT`(ネット不安定)で落ちることがある。
  `--fetch-timeout=120000 --fetch-retries=5` を付けて再試行で回避。
- ファイルロック回避のため、依存を入れ替える前に開発サーバー(Metro)は止めておく。

## Android 版の機能(移植の参照元)
`...\mypomodolotimer\app\src\main\java\...\model\TimerModels.kt` 参照。
- `Preset` = `id` + `name` + `taskName` + `steps`(`TimerStep` の並び) + `repeatCount`。全ステップを repeatCount 周繰り返す。
- `TimerStep` = `type`(WORK | BREAK) + `durationSeconds`。
- 制約: プリセット最大 20、ステップ最大 30、繰り返し 1〜99。空名前・ステップ無し・0秒・繰返し範囲外はバリデーションNG。
- 既定プリセット「ポモドーロ」= 作業25分 → 休憩5分 を 4 周。
- 永続化は DataStore、完了音あり(Expo 版では AsyncStorage / expo-av 等で対応予定)。

## 移植ロードマップ
- **D-1**(次やる): 既定プリセット数種から選択 + 作業/休憩ステップを順に消化し repeatCount 周回す。WORK→BREAK 自動遷移、周回・種別の表示。
- **D-2**: プリセットの新規作成/編集(タスク名・ステップ・繰返し、一覧+編集画面、React Navigation、バリデーション)。
- **D-3**: 端末保存(AsyncStorage、再起動後も残る)。
- **D-4**: 仕上げ(完了音/バイブ、配色、タスク名表示 など)。

## 作業の進め方(ユーザー方針)
- 変更前に必ず作業計画を提示して確認を取る。一度に大量変更せず、小さく段階的に。
- 不明点は止めて質問する。指示外のファイルは勝手に変更しない。`.env` は読まない/変えない。
- 応答は日本語(技術用語・コード識別子は原語のまま)。

## 後回しの整理タスク(任意)
- 作業中の一時ファイル(`_*.log`、`expo-qr.png`)は `.gitignore` 追加候補。`gen-qr.js` は QR 再生成に使うので残す。
- このリポジトリは `create-expo-app` が `.git` 初期化済みだが未コミット。実験を残すなら初回コミットを検討。

## Git / コミット時の注意
- Bash ツールでコミットするとき、PowerShell の here-string 構文(`@"..."@` / `@'...'@`)を使わない。
  Bash に漏れると余計な `@` がメッセージに混入し、後から amend する羽目になる。
  `git commit -m "..."`(単純なクォート)、または一時ファイル経由 `git commit -F <file>` を使う。

## コードレビュー(codex)時の注意
- `codex exec` やバックグラウンドレビューを起動するときは、stdin を `< /dev/null` で
  リダイレクトする。開いたままだと無言でハングし、再起動が必要になる。

@AGENTS.md
