import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { createPendingMeal, getMeal, recentMeals } from '@/data/repos/meals';
import { useCtx, useMutate, useQuery, useRefresh, useSettings } from '@/data/store';
import { defaultMealType, isLocalDate, MealType, toLocalDate } from '@/domain/dates';
import { runJob } from '@/features/fuel/ai-queue';
import { mealTitle } from '@/features/fuel/MealRow';
import { PROVIDERS } from '@/services/ai/provider';
import { preparePhoto } from '@/services/images';
import { getApiKey } from '@/services/secrets';
import { Button, Card, Em, Field, Row, Screen, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

const TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const LABEL: Record<MealType, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

export default function LogMeal() {
  const t = useTheme();
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date && isLocalDate(params.date) ? params.date : toLocalDate(new Date());
  const ctx = useCtx();
  const mutate = useMutate();
  const refresh = useRefresh();
  const settings = useSettings();
  const [mealType, setMealType] = useState<MealType>(() => defaultMealType(new Date()));
  const [photo, setPhoto] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const usuals = useQuery((c) => recentMeals(c, 10), []);

  const pick = async (camera: boolean) => {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return Alert.alert('Camera not allowed', 'You can choose a photo from your gallery instead, or allow camera access in Android settings.');
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9, exif: false };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  };

  const submit = async () => {
    if (!photo && !text.trim()) return;
    setBusy(true);
    try {
      const tempId = ctx.newId();
      const files = photo ? await preparePhoto(photo, tempId) : null;
      const ai = settings.ai;
      const mealId = mutate((c) =>
        createPendingMeal(c, {
          localDate: date,
          mealType,
          description: text.trim() || null,
          thumbPath: files?.thumbPath ?? null,
          requestImagePath: files?.requestPath ?? null,
          provider: ai.provider,
          model: ai.model || PROVIDERS[ai.provider].defaultModel,
        }),
      );
      const job = getMeal(ctx, mealId)?.job;
      const key = await getApiKey(ai.provider);
      if (!key || !job) {
        Alert.alert('Saved for later', 'Add an AI key in Settings to get an estimate. The meal waits in Fuel until then, or you can fill it in by hand.');
        router.back();
        return;
      }
      const out = await runJob(ctx, job);
      refresh();
      if (out.status === 'done') router.replace(`/meal/${mealId}`);
      else {
        Alert.alert('Saved, estimate pending', out.message);
        router.back();
      }
    } finally {
      setBusy(false);
    }
  };

  if (busy) {
    return (
      <Screen>
        <Card style={{ alignItems: 'center', paddingVertical: t.space.xxl }}>
          {photo ? <Image source={{ uri: photo }} style={{ width: 160, height: 160, borderRadius: t.radius.lg }} /> : null}
          <T kind="heading">
            Putting your meal <Em>together…</Em>
          </T>
          <T kind="muted">This can take up to 30 seconds.</T>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Row style={{ flexWrap: 'wrap' }} gap={t.space.sm}>
        {TYPES.map((m) => (
          <Button key={m} compact kind={m === mealType ? 'primary' : 'secondary'} label={LABEL[m]} onPress={() => setMealType(m)} />
        ))}
      </Row>

      <Card>
        {photo ? (
          <View style={{ gap: t.space.sm }}>
            <Image source={{ uri: photo }} style={{ height: 220, borderRadius: t.radius.md }} contentFit="cover" accessibilityLabel="Meal photo" />
            <Button compact kind="quiet" label="Remove photo" onPress={() => setPhoto(null)} />
          </View>
        ) : (
          <Row>
            <Button label="Take photo" onPress={() => pick(true)} style={{ flex: 1 }} />
            <Button label="Choose photo" onPress={() => pick(false)} style={{ flex: 1 }} />
          </Row>
        )}
        <Field label="What did you eat?" placeholder="e.g. 2 roti, dal, aloo sabzi" value={text} onChangeText={setText} multiline style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }} />
        <Button kind="primary" label="Estimate" disabled={!photo && !text.trim()} onPress={submit} />
        <T kind="small">Only this photo and text are sent to {PROVIDERS[settings.ai.provider].label}. You review every estimate before it counts.</T>
      </Card>

      {usuals.length ? (
        <Card>
          <T kind="heading">Your usuals</T>
          {usuals.map((m) => (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              accessibilityLabel={`Log again: ${mealTitle(m)}`}
              onPress={() => router.replace(`/meal/draft?from=${m.id}&date=${date}&type=${mealType}`)}
              style={{ minHeight: t.touch, justifyContent: 'center' }}>
              <T kind="body" numberOfLines={1}>
                {mealTitle(m)}
              </T>
              <T kind="small">{Math.round(m.kcal)} kcal</T>
            </Pressable>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
