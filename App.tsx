import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

// ── データモデル(Android 版 TimerModels.kt に準拠) ───────────────────
type StepType = 'WORK' | 'BREAK';

type TimerStep = {
  type: StepType;
  durationSeconds: number;
};

type Preset = {
  id: string;
  name: string;
  taskName: string; // 表示は D-4 で対応。D-1 では保持のみ
  steps: TimerStep[];
  repeatCount: number; // 全ステップをこの回数くり返す
};

// 既定プリセット(D-2 で編集機能を入れるまではここに直書き)
const PRESETS: Preset[] = [
  {
    id: 'pomodoro',
    name: 'ポモドーロ',
    taskName: '集中タスク',
    steps: [
      { type: 'WORK', durationSeconds: 25 * 60 },
      { type: 'BREAK', durationSeconds: 5 * 60 },
    ],
    repeatCount: 4,
  },
  {
    id: 'short',
    name: 'ショート',
    taskName: 'ショート集中',
    steps: [
      { type: 'WORK', durationSeconds: 20 },
      { type: 'BREAK', durationSeconds: 5 },
    ],
    repeatCount: 3,
  },
  {
    id: 'deep',
    name: 'ディープ',
    taskName: 'ディープワーク',
    steps: [
      { type: 'WORK', durationSeconds: 30 },
      { type: 'BREAK', durationSeconds: 5 },
    ],
    repeatCount: 6,
  },
  {
    id: 'test',
    name: 'テスト用',
    taskName: '動作確認',
    steps: [
      { type: 'WORK', durationSeconds: 5 },
      { type: 'BREAK', durationSeconds: 3 },
    ],
    repeatCount: 2,
  },
];

// シーケンス = steps を repeatCount 周ぶん展開したもの。各要素に周回番号を付与。
type SequenceItem = {
  type: StepType;
  durationSeconds: number;
  round: number; // 1 始まり
};

function buildSequence(preset: Preset): SequenceItem[] {
  const items: SequenceItem[] = [];
  for (let r = 0; r < preset.repeatCount; r++) {
    for (const step of preset.steps) {
      items.push({
        type: step.type,
        durationSeconds: step.durationSeconds,
        round: r + 1,
      });
    }
  }
  return items;
}

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default function App() {
  const [selectedPresetId, setSelectedPresetId] = useState(PRESETS[0].id);

  const preset = useMemo(
    () => PRESETS.find((p) => p.id === selectedPresetId) ?? PRESETS[0],
    [selectedPresetId],
  );
  const sequence = useMemo(() => buildSequence(preset), [preset]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [remaining, setRemaining] = useState(sequence[0].durationSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [hasStarted, setHasStarted] = useState(false); // 一度でも開始したか(待機中表示の判定用)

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

  const selectPreset = (id: string) => {
    if (id === selectedPresetId) {
      return;
    }
    const next = PRESETS.find((p) => p.id === id) ?? PRESETS[0];
    setSelectedPresetId(id);
    setIsRunning(false);
    setFinished(false);
    setHasStarted(false);
    setCurrentIndex(0);
    setRemaining(next.steps[0].durationSeconds);
  };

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
      <Text style={styles.label}>POMODORO</Text>

      <View style={styles.presetRow}>
        {PRESETS.map((p) => {
          const selected = p.id === selectedPresetId;
          return (
            <Pressable
              key={p.id}
              onPress={() => selectPreset(p.id)}
              style={({ pressed }) => [
                styles.chip,
                selected && styles.chipSelected,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {p.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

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

      <StatusBar style="light" />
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
  label: {
    color: '#a39fc9',
    fontSize: 16,
    letterSpacing: 6,
    marginBottom: 20,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 28,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#4a4763',
  },
  chipSelected: {
    backgroundColor: '#ec5f59',
    borderColor: '#ec5f59',
  },
  chipText: {
    color: '#c8c5e0',
    fontSize: 14,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: '#ffffff',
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
