import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors } from '../theme/colors';

type ProgressRingProps = {
  progress: number; // 残り割合 0..1(満=1 で全周、0 で空)。範囲外は内部でクランプ
  color: string; // 進捗弧の色(WORK / BREAK で切替)
  size?: number; // 外形の一辺(px)
  strokeWidth?: number; // 弧・トラックの線の太さ
  trackColor?: string; // 背景トラック(消化済み)の色
  children?: ReactNode; // 中央に重ねる要素(残り時間など)
};

/**
 * 残り時間を満ち欠けで示す時計型リング(案A: 親から渡る progress の刻みで更新、滑らかアニメなし)。
 * 12時方向起点・時計回りに弧を描き、progress=1 で全周、0 で空(完了時)になる。
 * 進捗は strokeDasharray=円周 / strokeDashoffset=円周×(1-progress) で表現する。
 */
export function ProgressRing({
  progress,
  color,
  size = 280,
  strokeWidth = 14,
  trackColor = colors.border,
  children,
}: ProgressRingProps) {
  const clamped = Math.min(Math.max(progress, 0), 1);
  const radius = (size - strokeWidth) / 2; // 線が外形からはみ出ないよう半幅ぶん内側へ
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const dashOffset = circumference * (1 - clamped);

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {/* 背景トラック(全周・消化済みの土台) */}
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* 進捗弧。12時起点で残り時間が時計回りに減るようにする。
            SVG の円は3時起点・時計回りに描かれるため、rotate(-90) で起点を12時へ移し、
            さらに中心の縦軸で水平ミラー(scale(-1 1))して描画向きを反転 → 先端が時計回りに減る。
            残り0(完了/空)では長さ0弧に round cap が点として残るため描画しない。 */}
        {clamped > 0 && (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`translate(${size} 0) scale(-1 1) rotate(-90 ${center} ${center})`}
          />
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
