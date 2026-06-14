import type { NativeStackScreenProps } from '@react-navigation/native-stack';

/** スタックの画面と、それぞれが受け取るパラメータ。 */
export type RootStackParamList = {
  Timer: undefined;
  Presets: undefined;
  // presetId なし(または undefined) = 新規作成、あり = その ID を編集
  EditPreset: { presetId?: string } | undefined;
};

export type RootStackScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;
