import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { HeaderButton } from '../components/HeaderButton';
import {
  MAX_PRESETS,
  MAX_REPEAT,
  MAX_STEPS,
  MIN_REPEAT,
  makeId,
  type Preset,
  type PresetError,
  type StepType,
} from '../models/preset';
import type { RootStackScreenProps } from '../navigation/types';
import { usePresets } from '../presets/PresetsContext';
import { colors } from '../theme/colors';

// ── 編集用ドラフト(分・秒は入力途中の文字列のまま保持。Android 版 EditPresetViewModel に準拠) ──

type StepDraft = {
  type: StepType;
  minutes: string;
  seconds: string;
  key: string; // リストの key 用。並べ替え・削除で入力状態が別ステップへ移らないよう安定させる
};

type Draft = {
  name: string;
  taskName: string;
  repeat: string;
  steps: StepDraft[];
};

function emptyDraft(): Draft {
  return {
    name: '',
    taskName: '',
    repeat: '1',
    steps: [{ type: 'WORK', minutes: '25', seconds: '00', key: makeId() }],
  };
}

function presetToDraft(p: Preset): Draft {
  return {
    name: p.name,
    taskName: p.taskName,
    repeat: String(p.repeatCount),
    steps: p.steps.map((s) => ({
      type: s.type,
      minutes: String(Math.floor(s.durationSeconds / 60)),
      seconds: String(s.durationSeconds % 60).padStart(2, '0'),
      key: makeId(),
    })),
  };
}

function draftToPreset(id: string, d: Draft): Preset {
  return {
    id,
    name: d.name.trim(),
    taskName: d.taskName.trim(),
    steps: d.steps.map((s) => ({
      type: s.type,
      durationSeconds: (parseInt(s.minutes, 10) || 0) * 60 + (parseInt(s.seconds, 10) || 0),
    })),
    repeatCount: parseInt(d.repeat, 10) || 0,
  };
}

const digitsOnly = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);

/** 秒は0〜59に収める(数字のみ・最大2桁、超過は59へ)。空は途中入力として許容。 */
function clampSeconds(value: string): string {
  const digits = digitsOnly(value, 2);
  if (digits === '') return '';
  const n = parseInt(digits, 10);
  return n > 59 ? '59' : digits;
}

function errorMessage(error: PresetError): string {
  switch (error) {
    case 'BLANK_NAME':
      return 'プリセット名を入力してください';
    case 'NO_STEPS':
      return 'ステップを1つ以上追加してください';
    case 'TOO_MANY_STEPS':
      return `ステップは最大 ${MAX_STEPS} 個までです`;
    case 'NON_POSITIVE_DURATION':
      return '各ステップの時間は 1 秒以上にしてください';
    case 'INVALID_REPEAT':
      return `繰り返し回数は ${MIN_REPEAT}〜${MAX_REPEAT} で指定してください`;
  }
}

export function EditPresetScreen({ navigation, route }: RootStackScreenProps<'EditPreset'>) {
  const { getPreset, save, remove, canDelete } = usePresets();

  const presetId = route.params?.presetId;
  const isNew = presetId == null;

  const existing = presetId ? getPreset(presetId) : undefined;
  const [draft, setDraft] = useState<Draft>(() =>
    existing ? presetToDraft(existing) : emptyDraft(),
  );
  // 新規は生成時に一度だけ id を決め、保存を冪等にする(編集は既存 id を使う)。
  // useState の遅延初期化で makeId を毎レンダー呼ばないようにする。
  const [id] = useState(() => presetId ?? makeId());

  const [error, setError] = useState<PresetError | null>(null);
  const [tooMany, setTooMany] = useState(false);

  // 編集対象が見つからない(削除済み等)場合は黙って閉じる(多重発火を防ぐ)
  const exitedRef = useRef(false);
  useEffect(() => {
    if (presetId && !existing && !exitedRef.current) {
      exitedRef.current = true;
      navigation.goBack();
    }
  }, [presetId, existing, navigation]);

  // 入力途中の draft を常に最新で参照できるようにする(ヘッダーの保存ボタン用)。
  // レンダー中の代入を避け useLayoutEffect で同期する(描画前に走るので保存時は常に最新)。
  const draftRef = useRef(draft);
  useLayoutEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  // 入力があればエラー表示を解除する(Android 版で error=null にしているのと同じ)
  const clearErrors = () => {
    setError(null);
    setTooMany(false);
  };

  const update = (block: (d: Draft) => Draft) => {
    setDraft((d) => block(d));
    clearErrors();
  };

  const updateStep = (index: number, block: (s: StepDraft) => StepDraft) =>
    update((d) => ({
      ...d,
      steps: d.steps.map((s, i) => (i === index ? block(s) : s)),
    }));

  const addStep = () =>
    update((d) =>
      d.steps.length >= MAX_STEPS
        ? d
        : { ...d, steps: [...d.steps, { type: 'BREAK', minutes: '5', seconds: '00', key: makeId() }] },
    );

  const removeStep = (index: number) =>
    update((d) =>
      // 最低1ステップは残す(0ステップは不正)
      d.steps.length <= 1 ? d : { ...d, steps: d.steps.filter((_, i) => i !== index) },
    );

  const moveStep = (index: number, dir: -1 | 1) =>
    update((d) => {
      const target = index + dir;
      if (target < 0 || target >= d.steps.length) return d;
      const steps = d.steps.slice();
      [steps[index], steps[target]] = [steps[target], steps[index]];
      return { ...d, steps };
    });

  const handleSave = useCallback(() => {
    const preset = draftToPreset(id, draftRef.current);
    const result = save(preset);
    if (result.type === 'Saved') {
      navigation.goBack();
    } else if (result.type === 'Invalid') {
      setError(result.error);
      setTooMany(false);
    } else {
      setTooMany(true);
      setError(null);
    }
  }, [id, save, navigation]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isNew ? '新規プリセット' : 'プリセットを編集',
      headerRight: () => <HeaderButton title="保存" onPress={handleSave} />,
    });
  }, [navigation, isNew, handleSave]);

  const handleDelete = () => {
    Alert.alert('プリセットを削除', `「${draft.name.trim() || '名称未設定'}」を削除しますか?`, [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: () => {
          remove(id);
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
    >
      <Field label="プリセット名">
        <TextInput
          value={draft.name}
          onChangeText={(v) => update((d) => ({ ...d, name: v }))}
          placeholder="例: 資格の勉強"
          placeholderTextColor={colors.placeholder}
          style={[styles.input, error === 'BLANK_NAME' && styles.inputError]}
        />
      </Field>

      <Field label="タスク名(任意)">
        <TextInput
          value={draft.taskName}
          onChangeText={(v) => update((d) => ({ ...d, taskName: v }))}
          placeholder="タイマー上部に表示(D-4 で対応)"
          placeholderTextColor={colors.placeholder}
          style={styles.input}
        />
      </Field>

      <Field label="繰り返し回数">
        <TextInput
          value={draft.repeat}
          onChangeText={(v) => update((d) => ({ ...d, repeat: digitsOnly(v, 3) }))}
          keyboardType="number-pad"
          style={[styles.input, styles.repeatInput, error === 'INVALID_REPEAT' && styles.inputError]}
        />
      </Field>

      <Text style={styles.sectionHeader}>ステップ</Text>

      {draft.steps.map((step, index) => (
        <StepEditor
          key={step.key}
          step={step}
          isFirst={index === 0}
          isLast={index === draft.steps.length - 1}
          canDelete={draft.steps.length > 1}
          onTypeChange={(type) => updateStep(index, (s) => ({ ...s, type }))}
          onMinutesChange={(v) => updateStep(index, (s) => ({ ...s, minutes: digitsOnly(v, 3) }))}
          onSecondsChange={(v) => updateStep(index, (s) => ({ ...s, seconds: clampSeconds(v) }))}
          onMoveUp={() => moveStep(index, -1)}
          onMoveDown={() => moveStep(index, 1)}
          onRemove={() => removeStep(index)}
        />
      ))}

      <Pressable
        onPress={addStep}
        disabled={draft.steps.length >= MAX_STEPS}
        style={({ pressed }) => [
          styles.addButton,
          draft.steps.length >= MAX_STEPS && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.addButtonText}>+ ステップを追加</Text>
      </Pressable>

      {(error || tooMany) && (
        <Text style={styles.errorText}>
          {tooMany ? `プリセットは最大 ${MAX_PRESETS} 個までです` : errorMessage(error!)}
        </Text>
      )}

      {!isNew && (
        <Pressable
          onPress={handleDelete}
          disabled={!canDelete}
          style={({ pressed }) => [
            styles.deleteButton,
            !canDelete && styles.disabled,
            pressed && canDelete && styles.pressed,
          ]}
        >
          <Text style={styles.deleteButtonText}>
            {canDelete ? 'このプリセットを削除' : '最後の1件は削除できません'}
          </Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

function StepEditor({
  step,
  isFirst,
  isLast,
  canDelete,
  onTypeChange,
  onMinutesChange,
  onSecondsChange,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  step: StepDraft;
  isFirst: boolean;
  isLast: boolean;
  canDelete: boolean;
  onTypeChange: (type: StepType) => void;
  onMinutesChange: (value: string) => void;
  onSecondsChange: (value: string) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}) {
  return (
    <View style={styles.stepCard}>
      <View style={styles.stepMain}>
        <View style={styles.typeRow}>
          <TypeChip label="作業" active={step.type === 'WORK'} onPress={() => onTypeChange('WORK')} />
          <TypeChip label="休憩" active={step.type === 'BREAK'} onPress={() => onTypeChange('BREAK')} />
        </View>
        <View style={styles.durationRow}>
          <TextInput
            value={step.minutes}
            onChangeText={onMinutesChange}
            keyboardType="number-pad"
            style={[styles.input, styles.durationInput]}
          />
          <Text style={styles.unit}>分</Text>
          <TextInput
            value={step.seconds}
            onChangeText={onSecondsChange}
            keyboardType="number-pad"
            style={[styles.input, styles.durationInput]}
          />
          <Text style={styles.unit}>秒</Text>
        </View>
      </View>
      <View style={styles.stepActions}>
        <StepAction label="↑" onPress={onMoveUp} disabled={isFirst} />
        <StepAction label="↓" onPress={onMoveDown} disabled={isLast} />
        <StepAction label="削除" onPress={onRemove} disabled={!canDelete} danger />
      </View>
    </View>
  );
}

function TypeChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function StepAction({
  label,
  onPress,
  disabled,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [
        styles.stepAction,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text style={[styles.stepActionText, danger && !disabled && styles.stepActionDanger]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 48,
    gap: 12,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    color: colors.textPrimary,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  inputError: {
    borderColor: colors.work,
  },
  repeatInput: {
    width: 120,
  },
  sectionHeader: {
    color: colors.textSubtle,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 8,
  },
  stepCard: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceCard,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  stepMain: {
    flex: 1,
    gap: 10,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.work,
    borderColor: colors.work,
  },
  chipText: {
    color: colors.textSubtle,
    fontSize: 14,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.textPrimary,
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  durationInput: {
    width: 64,
    textAlign: 'center',
  },
  unit: {
    color: colors.textSubtle,
    fontSize: 15,
    marginHorizontal: 8,
  },
  stepActions: {
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  stepAction: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  stepActionText: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '600',
  },
  stepActionDanger: {
    color: colors.work,
  },
  addButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  addButtonText: {
    color: colors.textSubtle,
    fontSize: 15,
    fontWeight: '600',
  },
  errorText: {
    color: colors.work,
    fontSize: 14,
    marginTop: 4,
  },
  deleteButton: {
    marginTop: 24,
    paddingVertical: 12,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: colors.work,
    fontSize: 15,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.6,
  },
});
