// アプリ共通のカラーパレット。画面と(D-4 で追加予定の)プログレスリングで共有する design token。
// 個別スタイルへ 16 進数をベタ書きせず、ここを参照して配色の一貫性を保つ。
export const colors = {
  background: '#1f1d2b',
  textPrimary: '#ffffff',
  textMuted: '#a39fc9',
  work: '#ec5f59', // 作業ステップ(兼アクセント)
  break: '#5cc6b0', // 休憩ステップ
  border: '#4a4763',
  secondaryButtonText: '#c8c5e0',
} as const;
