import { useLayoutEffect } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { HeaderButton } from '../components/HeaderButton';
import type { Preset } from '../models/preset';
import type { RootStackScreenProps } from '../navigation/types';
import { usePresets } from '../presets/PresetsContext';

export function PresetsScreen({ navigation }: RootStackScreenProps<'Presets'>) {
  const { presets, selectedId, select } = usePresets();

  // ヘッダー右上に「新規」(新規作成画面へ。presetId なし = 新規)
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderButton title="新規" onPress={() => navigation.navigate('EditPreset')} />
      ),
    });
  }, [navigation]);

  // 行タップで選択し、タイマー画面へ戻る
  const handleSelect = (id: string) => {
    select(id);
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={presets}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <PresetRow
            preset={item}
            selected={item.id === selectedId}
            onSelect={() => handleSelect(item.id)}
            onEdit={() => navigation.navigate('EditPreset', { presetId: item.id })}
          />
        )}
      />
    </View>
  );
}

function PresetRow({
  preset,
  selected,
  onSelect,
  onEdit,
}: {
  preset: Preset;
  selected: boolean;
  onSelect: () => void;
  onEdit: () => void;
}) {
  return (
    <Pressable
      onPress={onSelect}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected && <View style={styles.radioDot} />}
      </View>
      <View style={styles.rowText}>
        <Text style={styles.name}>{preset.name}</Text>
        <Text style={styles.summary}>
          {preset.steps.length} ステップ / {preset.repeatCount} 周
        </Text>
      </View>
      <Pressable
        onPress={onEdit}
        hitSlop={8}
        style={({ pressed }) => [styles.editButton, pressed && styles.editButtonPressed]}
      >
        <Text style={styles.editText}>編集</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1f1d2b',
  },
  listContent: {
    paddingVertical: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 12,
  },
  rowPressed: {
    backgroundColor: '#2a2838',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#4a4763',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: '#ec5f59',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ec5f59',
  },
  rowText: {
    flex: 1,
    marginLeft: 16,
  },
  name: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '600',
  },
  summary: {
    color: '#a39fc9',
    fontSize: 14,
    marginTop: 2,
  },
  editButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  editButtonPressed: {
    opacity: 0.6,
  },
  editText: {
    color: '#ec5f59',
    fontSize: 15,
    fontWeight: '600',
  },
});
