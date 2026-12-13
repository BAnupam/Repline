import { router } from 'expo-router';
import { Fragment } from 'react';

import { dayTotals, mealsForDate } from '@/data/repos/meals';
import { useQuery, useSettings } from '@/data/store';
import type { MealType } from '@/domain/dates';
import { DateHeader } from '@/features/common/DateHeader';
import { useSelectedDate } from '@/features/common/hooks';
import { AttentionStrip } from '@/features/fuel/AttentionStrip';
import { MealRow } from '@/features/fuel/MealRow';
import { NutritionCard } from '@/features/fuel/NutritionCard';
import { Button, Card, Divider, Empty, Row, Screen, T } from '@/ui/primitives';

const GROUPS: { type: MealType; label: string }[] = [
  { type: 'breakfast', label: 'Breakfast' },
  { type: 'lunch', label: 'Lunch' },
  { type: 'dinner', label: 'Dinner' },
  { type: 'snack', label: 'Snack' },
];

export default function FuelScreen() {
  const { date } = useSelectedDate();
  const settings = useSettings();
  const meals = useQuery((ctx) => mealsForDate(ctx, date), [date]);
  const totals = useQuery((ctx) => dayTotals(ctx, date), [date]);
  const pending = meals.filter((m) => m.status === 'pending_estimate').length;

  return (
    <Screen>
      <DateHeader eyebrow="Fuel" />
      <AttentionStrip />
      <NutritionCard totals={totals} targets={settings.targets} pending={pending} />
      <Row>
        <Button kind="primary" label="Log a meal" onPress={() => router.push(`/meal/new?date=${date}`)} style={{ flex: 1 }} />
        <Button label="Manual entry" onPress={() => router.push(`/meal/draft?date=${date}`)} style={{ flex: 1 }} />
      </Row>
      {meals.length === 0 ? (
        <Card>
          <Empty>Nothing logged for this day yet.</Empty>
        </Card>
      ) : (
        GROUPS.map((g) => {
          const list = meals.filter((m) => m.mealType === g.type);
          if (!list.length) return null;
          const kcal = list.reduce((s, m) => s + m.kcal, 0);
          return (
            <Card key={g.type}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T kind="heading">{g.label}</T>
                <T kind="muted">{Math.round(kcal)} kcal</T>
              </Row>
              {list.map((m, i) => (
                <Fragment key={m.id}>
                  {i > 0 ? <Divider /> : null}
                  <MealRow meal={m} />
                </Fragment>
              ))}
            </Card>
          );
        })
      )}
    </Screen>
  );
}
