import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  defaultPresets,
  deletePreset as deletePresetPure,
  upsertPreset,
  validatePreset,
  type Preset,
  type PresetSaveResult,
} from '../models/preset';
import { colors } from '../theme/colors';
import { loadState, saveState } from './storage';

/**
 * プリセット一覧と選択状態を全画面で共有する Context。
 * 端末(AsyncStorage)へ永続化し、再起動後も復元する(壊れ/未保存は defaults へフォールバック)。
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
  // 端末からの読み込み完了フラグ。完了までは保存しない(初期 defaults で上書きしないため)。
  const [hydrated, setHydrated] = useState(false);

  // マウント時に端末の保存データを読み込む。無効/未保存なら defaults のまま起動する。
  useEffect(() => {
    let cancelled = false;
    loadState().then((stored) => {
      if (cancelled) return;
      if (stored) {
        setPresets(stored.presets);
        setSelectedId(stored.selectedId);
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const select = useCallback((id: string) => setSelectedId(id), []);

  const getPreset = useCallback(
    (id: string) => presets.find((p) => p.id === id),
    [presets],
  );

  // save が常に最新リストを基準に upsert できるよう presets を ref にも同期する。
  // (関数更新だけだと同期的な PresetSaveResult を呼び出し側へ返せないため authoritative な ref を使う)
  const presetsRef = useRef(presets);
  useEffect(() => {
    presetsRef.current = presets;
  }, [presets]);

  const save = useCallback((preset: Preset): PresetSaveResult => {
    const error = validatePreset(preset);
    if (error) return { type: 'Invalid', error };
    const { list, result } = upsertPreset(presetsRef.current, preset);
    if (result.type === 'Saved') {
      presetsRef.current = list; // 同一tickの連続保存でも取りこぼさない
      setPresets(list);
    }
    return result;
  }, []);

  const remove = useCallback((id: string) => {
    // 最後の1件は残す。ガードは関数更新の中(=最新リスト基準)で行い stale closure を避ける。
    // 選択中を消しても selectedPreset 側が presets[0] にフォールバックするので selectedId はここで触らない。
    setPresets((cur) => (cur.length <= 1 ? cur : deletePresetPure(cur, id)));
  }, []);

  // 選択中プリセット。選択IDが一覧に無ければ先頭へフォールバックする。
  const selectedPreset = useMemo(
    () => presets.find((p) => p.id === selectedId) ?? presets[0],
    [presets, selectedId],
  );

  // hydrated 後、変化を端末へ保存する(fire-and-forget)。
  // 保存する選択IDはフォールバック後の値に揃える(表示と保存の不一致を防ぐ)。
  useEffect(() => {
    if (!hydrated) return;
    void saveState(presets, selectedPreset.id);
  }, [hydrated, presets, selectedPreset]);

  const value = useMemo<PresetsContextValue>(
    () => ({
      presets,
      selectedId: selectedPreset.id,
      selectedPreset,
      select,
      getPreset,
      save,
      remove,
      canDelete: presets.length > 1,
    }),
    [presets, selectedPreset, select, getPreset, save, remove],
  );

  // 読み込み完了までは children を描画しない(defaults のチラつき/保存競合を避ける)。
  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.work} />
      </View>
    );
  }

  return <PresetsContext.Provider value={value}>{children}</PresetsContext.Provider>;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});

export function usePresets(): PresetsContextValue {
  const ctx = useContext(PresetsContext);
  if (!ctx) {
    throw new Error('usePresets は PresetsProvider の内側で使ってください');
  }
  return ctx;
}
