import { useEffect, useLayoutEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useIsFocused } from '@react-navigation/native';

import { HeaderButton } from '../components/HeaderButton';
import { ProgressRing } from '../components/ProgressRing';
import { usePomodoroTimer } from '../hooks/usePomodoroTimer';
import { useTimerFeedback } from '../hooks/useTimerFeedback';
import { useScreenFlash } from '../hooks/useScreenFlash';
import type { RootStackScreenProps } from '../navigation/types';
import { usePresets } from '../presets/PresetsContext';
import { colors } from '../theme/colors';

/** keep-awake の識別タグ(他の解除と衝突しないよう固有名にする)。 */
const KEEP_AWAKE_TAG = 'pomodoro-timer';

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function TimerScreen({ navigation }: RootStackScreenProps<'Timer'>) {
  const { selectedPreset: preset } = usePresets();
  const feedback = useTimerFeedback();
  const { opacity: flashOpacity, color: flashColor, flash } = useScreenFlash();
  const isFocused = useIsFocused();

  const {
    current,
    isWork,
    remaining,
    progress,
    isRunning,
    finished,
    hasStarted,
    toggleStartPause,
    reset,
  } = usePomodoroTimer(preset, feedback);

  // タイマー画面を表示中(フォーカス)かつ計時中だけ画面を消さない。
  // native-stack は他画面を積んでも TimerScreen をマウントしたまま保つため、isRunning だけだと
  // 実行中に一覧/編集へ移っても点灯が残る。isFocused を条件に加え、離脱(blur)で解除する。
  useEffect(() => {
    if (!isRunning || !isFocused) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [isRunning, isFocused]);

  // 遷移時に画面を一瞬光らせる視覚通知。色は「実際に入ったステップ」の色にする
  // (ステップ順は作業/休憩を自由に並べられるため、終わった種別から推測せず入った相を直接見る)。
  // current は sequence の要素なので、ステップが変わったときだけ参照が変わる(同一ステップの
  // 毎秒再描画では不変)。preset 差し替え(選択変更/編集)は遷移ではないので preset 参照の変化で
  // 除外する(リセット直後の再描画は hasStarted=false でも弾かれる)。
  const prevStepRef = useRef(current);
  const prevPresetRef = useRef(preset);
  useEffect(() => {
    const stepChanged = current !== prevStepRef.current;
    const presetChanged = preset !== prevPresetRef.current;
    prevStepRef.current = current;
    prevPresetRef.current = preset;
    if (presetChanged || !stepChanged) return;
    if (hasStarted && !finished) {
      flash(isWork ? colors.work : colors.break);
    }
  }, [preset, current, isWork, hasStarted, finished, flash]);

  // 全完了の瞬間に1回光らせる(完了ではステップ index が変わらないので別効果で扱う)。
  useEffect(() => {
    if (finished) {
      flash(colors.work);
    }
  }, [finished, flash]);

  // ヘッダー: タイトルに選択中プリセット名、右上にプリセット一覧への導線
  useLayoutEffect(() => {
    navigation.setOptions({
      title: preset.name,
      headerRight: () => (
        <HeaderButton title="プリセット" onPress={() => navigation.navigate('Presets')} />
      ),
    });
  }, [navigation, preset.name]);

  const taskName = preset.taskName.trim();
  const stepTypeLabel = isWork ? '作業' : '休憩';
  const roundLabel = `${current.round} / ${preset.repeatCount} 周目`;
  const statusText = finished
    ? 'おつかれさま!'
    : isRunning
      ? isWork
        ? '集中中…'
        : '休憩中…'
      : hasStarted
        ? '一時停止中'
        : '準備OK';

  return (
    <View style={styles.container}>
      {taskName.length > 0 && (
        <Text style={styles.taskName} numberOfLines={2}>
          {taskName}
        </Text>
      )}
      <ProgressRing progress={progress} color={isWork ? colors.work : colors.break}>
        <Text style={[styles.stepType, isWork ? styles.workColor : styles.breakColor]}>
          {stepTypeLabel}
        </Text>
        <Text style={styles.time}>{formatTime(remaining)}</Text>
      </ProgressRing>
      <Text style={styles.round}>{roundLabel}</Text>
      <Text style={styles.status}>{statusText}</Text>

      <View style={styles.buttonRow}>
        <Pressable
          onPress={toggleStartPause}
          disabled={finished}
          style={({ pressed }) => [
            styles.button,
            styles.primaryButton,
            finished && styles.buttonDisabled,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.buttonText}>
            {finished ? '完了' : isRunning ? '一時停止' : 'スタート'}
          </Text>
        </Pressable>

        <Pressable
          onPress={reset}
          style={({ pressed }) => [
            styles.button,
            styles.secondaryButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={[styles.buttonText, styles.secondaryButtonText]}>リセット</Text>
        </Pressable>
      </View>

      {/* 遷移/完了時の視覚通知。タップは透過させる(操作を邪魔しない)。 */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: flashColor, opacity: flashOpacity }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  taskName: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 32,
  },
  stepType: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 4,
  },
  workColor: {
    color: colors.work,
  },
  breakColor: {
    color: colors.break,
  },
  time: {
    color: colors.textPrimary,
    fontSize: 60,
    fontWeight: '200',
    fontVariant: ['tabular-nums'],
  },
  round: {
    color: colors.textMuted,
    fontSize: 16,
    marginTop: 28,
  },
  status: {
    color: colors.textMuted,
    fontSize: 18,
    marginTop: 8,
    marginBottom: 48,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 16,
  },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 32,
    minWidth: 140,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: colors.work,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonPressed: {
    opacity: 0.7,
  },
  buttonText: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  secondaryButtonText: {
    color: colors.textSubtle,
  },
});
