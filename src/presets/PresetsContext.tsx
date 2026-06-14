import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  defaultPresets,
  deletePreset as deletePresetPure,
  upsertPreset,
  validatePreset,
  type Preset,
  type PresetSaveResult,
} from '../models/preset';

/**
 * プリセット一覧と選択状態を全画面で共有する Context。
 * いまはメモリ保持(アプリ再起動で初期値に戻る)。D-3 でこの内部を AsyncStorage に差し替える。
 */
type PresetsContextValue = {
  presets: Preset[];
  selectedId: string;
  selectedPreset: Preset;
  select: (id: string) => void;
  getPreset: (id: string) => Preset | undefined;
  /** 新規追加 or 更新。バリデーション→upsert を行い結果を返す。 */
  save: (preset: Preset) => PresetSaveResult;
  remove: (id: string) => void;
  /** 最後の1件は消せない(タイマーが必ず1つは回せるようにする)。 */
  canDelete: boolean;
};

const PresetsContext = createContext<PresetsContextValue | null>(null);

export function PresetsProvider({ children }: { children: ReactNode }) {
  const [presets, setPresets] = useState<Preset[]>(defaultPresets);
  const [selectedId, setSelectedId] = useState<string>(defaultPresets[0].id);

  const select = useCallback((id: string) => setSelectedId(id), []);

  const getPreset = useCallback(
    (id: string) => presets.find((p) => p.id === id),
    [presets],
  );

  const save = useCallback(
    (preset: Preset): PresetSaveResult => {
      const error = validatePreset(preset);
      if (error) return { type: 'Invalid', error };
      const { list, result } = upsertPreset(presets, preset);
      if (result.type === 'Saved') setPresets(list);
      return result;
    },
    [presets],
  );

  const remove = useCallback((id: string) => {
    // 最後の1件は残す。ガードは関数更新の中(=最新リスト基準)で行い stale closure を避ける。
    // 選択中を消しても selectedPreset 側が presets[0] にフォールバックするので selectedId はここで触らない。
    setPresets((cur) => (cur.length <= 1 ? cur : deletePresetPure(cur, id)));
  }, []);

  const value = useMemo<PresetsContextValue>(() => {
    const selectedPreset =
      presets.find((p) => p.id === selectedId) ?? presets[0];
    return {
      presets,
      selectedId: selectedPreset.id,
      selectedPreset,
      select,
      getPreset,
      save,
      remove,
      canDelete: presets.length > 1,
    };
  }, [presets, selectedId, select, getPreset, save, remove]);

  return <PresetsContext.Provider value={value}>{children}</PresetsContext.Provider>;
}

export function usePresets(): PresetsContextValue {
  const ctx = useContext(PresetsContext);
  if (!ctx) {
    throw new Error('usePresets は PresetsProvider の内側で使ってください');
  }
  return ctx;
}
