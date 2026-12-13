import { NativeTabs } from 'expo-router/native-tabs';

import { useQuery } from '@/data/store';
import { attentionMeals } from '@/data/repos/meals';
import { toIsoWithOffset } from '@/domain/dates';
import { useTheme } from '@/ui/theme';

export default function TabsLayout() {
  const t = useTheme();
  const attention = useQuery((ctx) => attentionMeals(ctx, toIsoWithOffset(new Date(ctx.now().getTime() - 24 * 3600_000))).length, []);
  return (
    <NativeTabs
      backgroundColor={t.colors.panel}
      iconColor={{ default: t.colors.muted, selected: t.colors.text }}
      indicatorColor={t.colors.accentSoft}
      labelStyle={{ default: { color: t.colors.muted }, selected: { color: t.colors.text } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="today" sf="sun.max" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="train">
        <NativeTabs.Trigger.Label>Train</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="fitness_center" sf="dumbbell" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="fuel">
        <NativeTabs.Trigger.Label>Fuel</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="restaurant" sf="fork.knife" />
        {attention > 0 ? <NativeTabs.Trigger.Badge>{String(attention)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="settings" sf="gearshape" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
