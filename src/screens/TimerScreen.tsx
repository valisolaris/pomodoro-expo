import { useLayoutEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { HeaderButton } from '../components/HeaderButton';
import { ProgressRing } from '../components/ProgressRing';
import { usePomodoroTimer } from '../hooks/usePomodoroTimer';
import { useTimerFeedback } from '../hooks/useTimerFeedback';
import type { RootStackScreenProps } from '../navigation/types';
import { usePresets } from '../presets/PresetsContext';
import { colors } from '../theme/colors';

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
    color: colors.secondaryButtonText,
  },
});
