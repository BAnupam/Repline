import { useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { createCustomExercise, searchExercises } from '@/data/repos/exercises';
import { useMutate, useQuery } from '@/data/store';
import type { ExerciseKind } from '@/domain/workout';
import { KIND_LABEL } from '@/features/common/format';
import { Badge, Button, Field, Row, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

const KINDS = Object.keys(KIND_LABEL) as ExerciseKind[];

export function ExercisePicker({ visible, onClose, onPick, title = 'Add exercise' }: { visible: boolean; onClose: () => void; onPick: (exerciseId: string) => void; title?: string }) {
  const t = useTheme();
  const mutate = useMutate();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const [kind, setKind] = useState<ExerciseKind>('weight_reps');
  const results = useQuery((ctx) => (visible ? searchExercises(ctx, q, 60) : []), [q, visible]);

  const create = () => {
    const name = q.trim();
    if (!name) return;
    const ex = mutate((ctx) => createCustomExercise(ctx, name, kind));
    setCreating(false);
    setQ('');
    onPick(ex.id);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.bg, padding: t.space.lg, gap: t.space.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="heading">{title}</T>
          <Button compact kind="quiet" label="Close" onPress={onClose} />
        </Row>
        <Field label="Search exercises" placeholder="e.g. bench, squat, row" value={q} onChangeText={setQ} autoFocus />
        {creating ? (
          <View style={{ gap: t.space.sm }}>
            <T kind="muted">New exercise “{q.trim() || '…'}”. What does a set record?</T>
            <Row style={{ flexWrap: 'wrap' }} gap={t.space.sm}>
              {KINDS.map((k) => (
                <Button key={k} compact kind={k === kind ? 'primary' : 'secondary'} label={KIND_LABEL[k]} onPress={() => setKind(k)} />
              ))}
            </Row>
            <Row>
              <Button label="Cancel" onPress={() => setCreating(false)} style={{ flex: 1 }} />
              <Button kind="primary" label="Create" disabled={!q.trim()} onPress={create} style={{ flex: 1 }} />
            </Row>
          </View>
        ) : (
          <Button kind="quiet" label={q.trim() ? `Create “${q.trim()}”` : 'Create a custom exercise'} onPress={() => setCreating(true)} />
        )}
        <FlatList
          data={results}
          keyExtractor={(e) => e.id}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: t.colors.border }} />}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" accessibilityLabel={`Pick ${item.name}`} onPress={() => onPick(item.id)} style={{ minHeight: t.touch + 8, justifyContent: 'center', paddingVertical: t.space.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T kind="body" style={{ flex: 1 }}>
                  {item.name}
                </T>
                {item.source !== 'library' ? <Badge label={item.source === 'hevy' ? 'Hevy' : 'Yours'} /> : null}
              </Row>
              <T kind="small">{[KIND_LABEL[item.kind], item.equipment, item.primaryMuscle].filter(Boolean).join(' · ')}</T>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}
