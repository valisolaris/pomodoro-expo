import { useCallback, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

/** 画面全体を一瞬光らせる視覚通知。opacity をオーバーレイに、color を背景色に割り当てて使う。 */
export type ScreenFlash = {
  opacity: Animated.Value; // オーバーレイの不透明度(0=透明)
  color: string; // 直近のフラッシュ色
  flash: (color: string) => void; // 指定色でフラッシュを発火
};

/** フラッシュのピーク不透明度(これ以上は眩しいので控えめに)。 */
const PEAK_OPACITY = 0.5;
/** フェードアウトにかける時間(ms)。 */
const FADE_DURATION_MS = 550;

/**
 * ステップ遷移/完了時の視覚通知用フック。{@link flash} を呼ぶと画面オーバーレイが
 * 指定色でパッと光ってからフェードアウトする。RN 標準の Animated のみ使用(新規依存なし)。
 */
export function useScreenFlash(): ScreenFlash {
  const opacity = useRef(new Animated.Value(0)).current;
  const [color, setColor] = useState('#ffffff');

  const flash = useCallback(
    (next: string) => {
      setColor(next);
      opacity.setValue(PEAK_OPACITY);
      Animated.timing(opacity, {
        toValue: 0,
        duration: FADE_DURATION_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    },
    [opacity],
  );

  return { opacity, color, flash };
}
