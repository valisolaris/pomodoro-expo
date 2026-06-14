import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { HeaderButton } from '../components/HeaderButton';
import { buildSequence } from '../models/preset';
import type { RootStackScreenProps } from '../navigation/types';
import { usePresets } from '../presets/PresetsContext';

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function TimerScreen({ navigation }: RootStackScreenProps<'Timer'>) {
  const { selectedPreset: preset } = usePresets();
  const sequence = useMemo(() => buildSequence(preset), [preset]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [remaining, setRemaining] = useState(sequence[0].durationSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [hasStarted, setHasStarted] = useState(false); // 一度でも開始したか(待機中表示の判定用)

  // ヘッダー: タイトルに選択中プリセット名、右上にプリセット一覧への導線
  useLayoutEffect(() => {
    navigation.setOptions({
      title: preset.name,
      headerRight: () => (
        <HeaderButton title="プリセット" onPress={() => navigation.navigate('Presets')} />
      ),
    });
  }, [navigation, preset.name]);

  // 選択プリセットが変わった/編集された(= preset の参照が変わった)らタイマーを初期化
  useEffect(() => {
    setIsRunning(false);
    setFinished(false);
    setHasStarted(false);
    setCurrentIndex(0);
    setRemaining(sequence[0].durationSeconds);
  }, [preset, sequence]);

  // 1秒ごとに残り時間を減らす(0で止め、遷移は別 effect が担当)
  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const id = setInterval(() => {
      setRemaining((prev) => Math.max(prev - 1, 0));
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning]);

  // 残りが0になったら次ステップへ自動遷移(無ければ完了)
  useEffect(() => {
    if (!isRunning || remaining > 0) {
      return;
    }
    const nextIndex = currentIndex + 1;
    if (nextIndex < sequence.length) {
      setCurrentIndex(nextIndex);
      setRemaining(sequence[nextIndex].durationSeconds);
    } else {
      setIsRunning(false);
      setFinished(true);
    }
  }, [remaining, isRunning, currentIndex, sequence]);

  const handleStartPause = () => {
    if (finished) {
      return;
    }
    if (!isRunning) {
      setHasStarted(true);
    }
    setIsRunning((prev) => !prev);
  };

  const handleReset = () => {
    setIsRunning(false);
    setFinished(false);
    setHasStarted(false);
    setCurrentIndex(0);
    setRemaining(sequence[0].durationSeconds);
  };

  const current = sequence[currentIndex] ?? sequence[0]; // 念のための防御的フォールバック
  const isWork = current.type === 'WORK';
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
      <Text style={[styles.stepType, isWork ? styles.workColor : styles.breakColor]}>
        {stepTypeLabel}
      </Text>
      <Text style={styles.time}>{formatTime(remaining)}</Text>
      <Text style={styles.round}>{roundLabel}</Text>
      <Text style={styles.status}>{statusText}</Text>

      <View style={styles.buttonRow}>
        <Pressable
          onPress={handleStartPause}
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
          onPress={handleReset}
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
    backgroundColor: '#1f1d2b',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  stepType: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 4,
  },
  workColor: {
    color: '#ec5f59',
  },
  breakColor: {
    color: '#5cc6b0',
  },
  time: {
    color: '#ffffff',
    fontSize: 88,
    fontWeight: '200',
    fontVariant: ['tabular-nums'],
  },
  round: {
    color: '#a39fc9',
    fontSize: 16,
    marginTop: 4,
  },
  status: {
    color: '#a39fc9',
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
    backgroundColor: '#ec5f59',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#4a4763',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonPressed: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  secondaryButtonText: {
    color: '#c8c5e0',
  },
});
