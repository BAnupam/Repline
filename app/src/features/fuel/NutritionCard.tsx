import { View } from 'react-native';

import type { Settings } from '@/data/repos/settings';
import { remaining } from '@/domain/nutrition';
import { Card, Progress, Row, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

type Totals = { kcal: number; proteinG: number; carbsG: number; fatG: number };

/** Day totals; with targets, progress and neutral "remaining / above target" wording (spec §3.1). */
export function NutritionCard({ totals, targets, pending }: { totals: Totals; targets: Settings['targets']; pending: number }) {
  const t = useTheme();
  const kcalLeft = remaining(targets.kcal, totals.kcal);
  const macros = [
    { label: 'Protein', value: totals.proteinG, target: targets.proteinG },
    { label: 'Carbs', value: totals.carbsG, target: targets.carbsG },
    { label: 'Fat', value: totals.fatG, target: targets.fatG },
  ];
  return (
    <Card>
      <T kind="eyebrow">Nutrition</T>
      <Row style={{ alignItems: 'flex-end' }} gap={t.space.sm}>
        <T kind="metric">{Math.round(totals.kcal)}</T>
        <T kind="muted" style={{ paddingBottom: 4 }}>
          kcal{targets.kcal ? ` of ${targets.kcal}` : ''}
        </T>
      </Row>
      {targets.kcal ? <Progress value={totals.kcal} max={targets.kcal} label={`Calories ${Math.round(totals.kcal)} of ${targets.kcal}`} /> : null}
      {kcalLeft ? (
        <T kind="small">
          {Math.round(kcalLeft.value)} kcal {kcalLeft.label}
        </T>
      ) : null}
      <Row style={{ alignItems: 'flex-start' }}>
        {macros.map((m) => (
          <View key={m.label} style={{ flex: 1, gap: 4 }}>
            <T kind="small">{m.label}</T>
            <T kind="body" style={{ fontWeight: '700' }}>
              {Math.round(m.value)} g{m.target ? <T kind="small"> / {m.target}</T> : null}
            </T>
            {m.target ? <Progress value={m.value} max={m.target} label={`${m.label} ${Math.round(m.value)} of ${m.target} grams`} /> : null}
          </View>
        ))}
      </Row>
      {pending > 0 ? (
        <T kind="small">
          {pending === 1 ? '1 meal is not counted until you review or fill it in.' : `${pending} meals are not counted until you review or fill them in.`}
        </T>
      ) : null}
    </Card>
  );
}
