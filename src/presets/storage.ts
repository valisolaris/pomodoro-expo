// ── プリセットの端末保存(AsyncStorage) ─────────────────────────────────
// Context から I/O を分離。読み戻し時は信頼できない JSON として扱い、
// 既存の validatePreset で最終チェックして壊れ値を弾く(0秒/小数/範囲外など)。

import AsyncStorage from '@react-native-async-storage/async-storage';

import { validatePreset, type Preset, type TimerStep } from '../models/preset';

// キーにバージョンを含め、スキーマ変更時は別キー扱いにできるようにする。
export const STORAGE_KEY = 'pomodoro.presets.v1';
export const SCHEMA_VERSION = 1;

export type PersistedState = {
  presets: Preset[];
  selectedId: string;
};

type StoredBlob = {
  version: number;
  presets: unknown;
  selectedId: unknown;
};

/** 信頼できない JSON 1件を Preset へ整形。形が違えば null(後段の validatePreset でも再検証)。 */
function sanitizePreset(raw: unknown): Preset | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;

  if (typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  if (!Array.isArray(r.steps)) return null;

  const steps: TimerStep[] = [];
  for (const s of r.steps) {
    if (typeof s !== 'object' || s === null) return null;
    const sr = s as Record<string, unknown>;
    if (sr.type !== 'WORK' && sr.type !== 'BREAK') return null;
    if (typeof sr.durationSeconds !== 'number') return null;
    steps.push({ type: sr.type, durationSeconds: sr.durationSeconds });
  }

  if (typeof r.repeatCount !== 'number') return null;

  const preset: Preset = {
    id: r.id,
    name: r.name,
    taskName: typeof r.taskName === 'string' ? r.taskName : '',
    steps,
    repeatCount: r.repeatCount,
  };

  // 制約違反(空名前/0秒/小数/繰返し範囲外 など)は破棄する。
  if (validatePreset(preset)) return null;
  return preset;
}

/**
 * 端末から状態を読み込む。未保存・壊れデータ・例外はすべて null を返し、
 * 呼び出し側は既定プリセットへフォールバックする。
 */
export async function loadState(): Promise<PersistedState | null> {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEY);
    if (!json) return null;

    const blob = JSON.parse(json) as StoredBlob;
    if (!blob || blob.version !== SCHEMA_VERSION || !Array.isArray(blob.presets)) {
      return null;
    }

    // 整形・検証しつつ ID 重複を除去(upsert は ID 一意を前提にするため)。
    const presets: Preset[] = [];
    const seen = new Set<string>();
    for (const raw of blob.presets) {
      const p = sanitizePreset(raw);
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
      presets.push(p);
    }
    if (presets.length === 0) return null;

    const selectedId =
      typeof blob.selectedId === 'string' && seen.has(blob.selectedId)
        ? blob.selectedId
        : presets[0].id;

    return { presets, selectedId };
  } catch (e) {
    console.warn('[presets] 保存データの読み込みに失敗。既定値で起動します。', e);
    return null;
  }
}

/** 状態を端末へ保存する(失敗は致命ではないので握って警告のみ)。 */
export async function saveState(presets: Preset[], selectedId: string): Promise<void> {
  try {
    const blob: StoredBlob = { version: SCHEMA_VERSION, presets, selectedId };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(blob));
  } catch (e) {
    console.warn('[presets] 保存に失敗しました。', e);
  }
}
