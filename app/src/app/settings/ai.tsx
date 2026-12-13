import { Linking } from 'react-native';
import { useEffect, useState } from 'react';

import { setSetting } from '@/data/repos/settings';
import { useMutate, useSettings } from '@/data/store';
import { estimateMeal, PROVIDERS, type ProviderId } from '@/services/ai/provider';
import { deleteApiKey, getApiKey, setApiKey } from '@/services/secrets';
import { Button, Card, Field, Row, Screen, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

/** Provider, key (hidden after save), model and Test key (spec §3.6). */
export default function AiSettings() {
  const t = useTheme();
  const s = useSettings();
  const mutate = useMutate();
  const provider = s.ai.provider;
  const info = PROVIDERS[provider];
  const [hasKey, setHasKey] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [model, setModel] = useState(s.ai.model ?? '');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    getApiKey(provider).then((k) => setHasKey(!!k));
  }, [provider]);

  const choose = (p: ProviderId) => {
    mutate((c) => setSetting(c, 'ai', { provider: p, model: null }));
    setModel('');
    setStatus(null);
  };

  const saveKey = async () => {
    if (!keyInput.trim()) return;
    await setApiKey(provider, keyInput);
    setKeyInput('');
    setHasKey(true);
    setStatus({ ok: true, text: 'Key saved on this phone.' });
  };

  const test = async () => {
    setTesting(true);
    setStatus(null);
    const out = await estimateMeal(provider, await getApiKey(provider), s.ai.model, { text: '1 banana', imageBase64Jpeg: null, mealType: 'snack', currentItems: null });
    setTesting(false);
    setStatus(out.ok ? { ok: true, text: `Working: “1 banana” ≈ ${Math.round(out.estimate.items.reduce((a, i) => a + i.kcal, 0))} kcal.` } : { ok: false, text: out.error.message });
  };

  return (
    <Screen>
      <Card>
        <T kind="heading">Provider</T>
        <Row style={{ flexWrap: 'wrap' }} gap={8}>
          {(Object.keys(PROVIDERS) as ProviderId[]).map((p) => (
            <Button key={p} compact kind={p === provider ? 'primary' : 'secondary'} label={PROVIDERS[p].label} onPress={() => choose(p)} />
          ))}
        </Row>
        {info.notice ? <T kind="small">{info.notice}</T> : null}
      </Card>

      <Card>
        <T kind="heading">API key</T>
        <T kind="muted">{hasKey ? 'A key is saved on this phone (hidden).' : 'No key yet. You bring your own key; it stays in this phone’s secure storage.'}</T>
        <Field label={hasKey ? 'Replace key' : 'Paste key'} value={keyInput} onChangeText={setKeyInput} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Paste your key" />
        <Row>
          <Button kind="primary" label="Save key" disabled={!keyInput.trim()} onPress={saveKey} style={{ flex: 1 }} />
          {hasKey ? (
            <Button
              kind="danger"
              label="Remove"
              onPress={async () => {
                await deleteApiKey(provider);
                setHasKey(false);
              }}
            />
          ) : null}
        </Row>
        <Button kind="quiet" label={`Get a key (${new URL(info.keyUrl).host})`} onPress={() => Linking.openURL(info.keyUrl)} />
      </Card>

      <Card>
        <T kind="heading">Model</T>
        <Field label={`Model (default ${info.defaultModel})`} value={model} onChangeText={setModel} autoCapitalize="none" autoCorrect={false} placeholder={info.defaultModel} onBlur={() => mutate((c) => setSetting(c, 'ai', { provider, model: model.trim() || null }))} />
      </Card>

      <Button label="Test key" busy={testing} disabled={!hasKey} onPress={test} />
      {status ? (
        <T kind="body" style={{ color: status.ok ? t.colors.success : t.colors.danger }}>
          {status.text}
        </T>
      ) : null}
      <T kind="small">Only the meal description and photo you log are sent, plus the meal type. No history, targets or other personal data.</T>
    </Screen>
  );
}
