// ── データモデル(Android 版 TimerModels.kt / PresetMutations.kt に準拠) ──────

export type StepType = 'WORK' | 'BREAK';

/** タイマーの1ステップ。時間は秒単位(例: 0:30 → 30秒、25:00 → 1500秒)。 */
export type TimerStep = {
  type: StepType;
  durationSeconds: number;
};

/**
 * 「作業 / 休憩」ステップを並べたプリセット。全ステップを repeatCount 周くり返す。
 * id は永続化・編集で安定して識別するための値(名前は重複・改名しうるため別に持つ)。
 * taskName はタイマー上部に表示するタスク名(表示対応は D-4。D-2 では保持のみ)。
 */
export type Preset = {
  id: string;
  name: string;
  taskName: string;
  steps: TimerStep[];
  repeatCount: number;
};

// 「確定仕様」の制約(Android 版 Preset.companion に準拠)
export const MAX_PRESETS = 20;
export const MAX_STEPS = 30;
export const MIN_REPEAT = 1;
export const MAX_REPEAT = 99;

/** プリセットのバリデーション結果。保存時の制約違反を表す(UI 層でメッセージへ変換)。 */
export type PresetError =
  | 'BLANK_NAME'
  | 'NO_STEPS'
  | 'TOO_MANY_STEPS'
  | 'NON_POSITIVE_DURATION'
  | 'INVALID_REPEAT';

/** 制約と照合する。問題なければ null、違反があれば最初に見つかった PresetError を返す。 */
export function validatePreset(preset: Preset): PresetError | null {
  if (preset.name.trim().length === 0) return 'BLANK_NAME';
  if (preset.steps.length === 0) return 'NO_STEPS';
  if (preset.steps.length > MAX_STEPS) return 'TOO_MANY_STEPS';
  // 時間が正の整数でないもの(0秒以下・NaN・小数・Infinity)は不正。
  // D-3 で保存データを読み戻す際の壊れ値もここで弾く。
  if (preset.steps.some((s) => !Number.isSafeInteger(s.durationSeconds) || s.durationSeconds <= 0)) {
    return 'NON_POSITIVE_DURATION';
  }
  // 繰返しは整数で MIN..MAX(NaN・小数を素通りさせると空 sequence でクラッシュしうる)
  if (
    !Number.isSafeInteger(preset.repeatCount) ||
    preset.repeatCount < MIN_REPEAT ||
    preset.repeatCount > MAX_REPEAT
  ) {
    return 'INVALID_REPEAT';
  }
  return null;
}

/** プリセット保存の結果。 */
export type PresetSaveResult =
  | { type: 'Saved' }
  | { type: 'TooMany' } // 上限到達中の新規追加
  | { type: 'Invalid'; error: PresetError };

/**
 * preset を一覧へ反映した新リストと結果を返す(純粋関数)。
 * id が一致する要素があれば置換、なければ末尾に追加する。上限到達中の新規追加は TooMany。
 * バリデーションは呼び出し側(usePresets.save)で先に行う。
 */
export function upsertPreset(
  current: Preset[],
  preset: Preset,
): { list: Preset[]; result: PresetSaveResult } {
  const index = current.findIndex((p) => p.id === preset.id);
  if (index >= 0) {
    const list = current.slice();
    list[index] = preset;
    return { list, result: { type: 'Saved' } };
  }
  if (current.length >= MAX_PRESETS) {
    return { list: current, result: { type: 'TooMany' } };
  }
  return { list: [...current, preset], result: { type: 'Saved' } };
}

/** id で1件削除した新リストを返す。 */
export function deletePreset(current: Preset[], id: string): Preset[] {
  return current.filter((p) => p.id !== id);
}

// ── シーケンス展開(steps を repeatCount 周ぶん展開し、周回番号を付与) ──────

export type SequenceItem = {
  type: StepType;
  durationSeconds: number;
  round: number; // 1 始まり
};

export function buildSequence(preset: Preset): SequenceItem[] {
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

/**
 * 一意な ID 生成(ステップの key・新規プリセットの id 用)。
 * Hermes に crypto.randomUUID が無い環境を避け、依存追加なしで衝突しにくい値を作る。
 */
let idCounter = 0;
export function makeId(): string {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

// 既定プリセット(端末に保存が無い/壊れている場合のフォールバック兼 初回シード)
export const defaultPresets: Preset[] = [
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
