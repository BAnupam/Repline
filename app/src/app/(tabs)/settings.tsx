import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Switch } from 'react-native';

import { pendingHealth } from '@/data/repos/health-outbox';
import { setSetting } from '@/data/repos/settings';
import { useCtx, useMutate, useQuery, useSettings } from '@/data/store';
import { flushHealthOutbox } from '@/features/settings/HealthConnectOutbox';
import { exportJournal } from '@/services/export';
import { hcOpenStore, hcRequestPermissions, hcStatus, type HcStatus } from '@/services/healthconnect';
import { PROVIDERS } from '@/services/ai/provider';
import { Button, Card, Divider, NumberField, Row, Screen, T } from '@/ui/primitives';
import { ACCENT_OPTIONS, useTheme } from '@/ui/theme';

export default function SettingsScreen() {
  const t = useTheme();
  const ctx = useCtx();
  const s = useSettings();
  const mutate = useMutate();
  const [exporting, setExporting] = useState(false);
  const [hc, setHc] = useState<HcStatus | null>(null);
  const hcPending = useQuery((c) => pendingHealth(c).length, []);

  useEffect(() => {
    hcStatus().then(setHc);
  }, []);

  const toggleHc = async (on: boolean) => {
    if (!on) return mutate((c) => setSetting(c, 'healthConnect', { enabled: false, lastError: null }));
    let status: Awaited<ReturnType<typeof hcStatus>>;
    try {
      status = await hcStatus();
    } catch {
      return Alert.alert('Health Connect not available', 'Repline could not reach Health Connect on this phone.');
    }
    setHc(status);
    if (status === 'not_installed' || status === 'update_required')
      return Alert.alert('Health Connect needed', 'Install or update Health Connect from the Play Store, then turn this on again.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Play Store', onPress: hcOpenStore },
      ]);
    if (status !== 'available') return Alert.alert('Health Connect not available', 'This phone does not support Health Connect.');
    let granted: boolean;
    try {
      granted = await hcRequestPermissions();
    } catch (e) {
      return Alert.alert('Could not ask Health Connect', e instanceof Error ? e.message : String(e));
    }
    if (!granted) return Alert.alert('Permission not granted', 'Repline needs permission to write exercise sessions and nutrition.');
    mutate((c) => setSetting(c, 'healthConnect', { enabled: true, lastError: null }));
    flushHealthOutbox(ctx);
  };

  const doExport = async () => {
    setExporting(true);
    try {
      await exportJournal(ctx);
    } catch (e) {
      Alert.alert('Export failed', (e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Screen>
      <T kind="eyebrow">Settings</T>
      <T kind="title">Make it yours.</T>

      <Card>
        <T kind="heading">Daily targets (optional)</T>
        <T kind="muted">Leave empty to see totals only.</T>
        <Row>
          <NumberField label="kcal" decimals={false} value={s.targets.kcal} onChange={(v) => mutate((c) => setSetting(c, 'targets', { ...s.targets, kcal: v && v > 0 ? Math.round(v) : null }))} />
          <NumberField label="Protein g" decimals={false} value={s.targets.proteinG} onChange={(v) => mutate((c) => setSetting(c, 'targets', { ...s.targets, proteinG: v && v > 0 ? Math.round(v) : null }))} />
        </Row>
        <Row>
          <NumberField label="Carbs g" decimals={false} value={s.targets.carbsG} onChange={(v) => mutate((c) => setSetting(c, 'targets', { ...s.targets, carbsG: v && v > 0 ? Math.round(v) : null }))} />
          <NumberField label="Fat g" decimals={false} value={s.targets.fatG} onChange={(v) => mutate((c) => setSetting(c, 'targets', { ...s.targets, fatG: v && v > 0 ? Math.round(v) : null }))} />
        </Row>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="heading">AI estimates</T>
          <Button compact label="Set up" onPress={() => router.push('/settings/ai')} />
        </Row>
        <T kind="muted">
          {PROVIDERS[s.ai.provider].label} · {s.ai.model || PROVIDERS[s.ai.provider].defaultModel}
        </T>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="heading" style={{ flex: 1 }}>
            Write to Health Connect
          </T>
          <Switch accessibilityLabel="Write to Health Connect" value={s.healthConnect.enabled} onValueChange={toggleHc} trackColor={{ true: t.colors.accentStrong }} />
        </Row>
        <T kind="muted">
          Finished workouts and logged meals are written to Health Connect. Imported Hevy workouts are not.{' '}
          {hc === 'unsupported' ? 'Not available on this phone.' : hc === 'not_installed' ? 'Health Connect is not installed.' : ''}
        </T>
        {s.healthConnect.lastError ? (
          <T kind="small" style={{ color: t.colors.danger }}>
            Last write failed: {s.healthConnect.lastError} ({hcPending} waiting to retry)
          </T>
        ) : null}
      </Card>

      <Card>
        <T kind="heading">Workout</T>
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="body">Default view</T>
          <Row gap={8}>
            {(['guided', 'table'] as const).map((v) => (
              <Button key={v} compact kind={s.workout.view === v ? 'primary' : 'secondary'} label={v === 'guided' ? 'Guided' : 'Table'} onPress={() => mutate((c) => setSetting(c, 'workout', { ...s.workout, view: v }))} />
            ))}
          </Row>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="body" style={{ flex: 1 }}>
            Rest chime every 30 s
          </T>
          <Switch accessibilityLabel="Rest chime every 30 seconds" value={s.workout.restChime} onValueChange={(v) => mutate((c) => setSetting(c, 'workout', { ...s.workout, restChime: v }))} trackColor={{ true: t.colors.accentStrong }} />
        </Row>
      </Card>

      <Card>
        <T kind="heading">Appearance</T>
        <Row gap={8}>
          {(['system', 'light', 'dark'] as const).map((v) => (
            <Button key={v} compact kind={s.appearance.scheme === v ? 'primary' : 'secondary'} label={v[0].toUpperCase() + v.slice(1)} onPress={() => mutate((c) => setSetting(c, 'appearance', { ...s.appearance, scheme: v }))} style={{ flex: 1 }} />
          ))}
        </Row>
        <Row style={{ flexWrap: 'wrap' }} gap={8}>
          {ACCENT_OPTIONS.map((a) => (
            <Button
              key={a.key}
              compact
              label={a.label}
              accessibilityLabel={`Accent ${a.label}${s.appearance.accent === a.key ? ', selected' : ''}`}
              style={{ backgroundColor: a.base, borderWidth: s.appearance.accent === a.key ? 2 : 0, borderColor: t.colors.text }}
              onPress={() => mutate((c) => setSetting(c, 'appearance', { ...s.appearance, accent: a.key }))}
            />
          ))}
        </Row>
      </Card>

      <Card>
        <T kind="heading">Your data</T>
        <Button label="Import from Hevy" onPress={() => router.push('/settings/import')} />
        <Divider />
        <Button label="Export journal (JSON)" busy={exporting} onPress={doExport} />
        <T kind="small">Everything except your API keys, shared through Android&apos;s share sheet.</T>
      </Card>

      <Button kind="quiet" label="About Repline" onPress={() => router.push('/settings/about')} />
    </Screen>
  );
}
