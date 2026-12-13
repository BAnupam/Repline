import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';

import { importHevyCsv, type ImportReport } from '@/data/repos/hevy-import';
import { useMutate } from '@/data/store';
import { HevyFormatError } from '@/domain/hevy/parse';
import { Button, Card, Screen, T } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

/** Hevy CSV import (spec §3.4). The file is read on the phone and the cached copy deleted afterwards. */
export default function ImportHevy() {
  const t = useTheme();
  const mutate = useMutate();
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async () => {
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'application/csv', 'text/plain', '*/*'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets[0]) return;
    setBusy(true);
    const file = new File(res.assets[0].uri);
    try {
      const text = await file.text();
      setReport(mutate((ctx) => importHevyCsv(ctx, text)));
    } catch (e) {
      setError(e instanceof HevyFormatError ? e.message : `The import stopped: ${(e as Error).message}. Nothing was imported.`);
    } finally {
      try {
        if (file.exists) file.delete();
      } catch {
        // cached copy only
      }
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Card>
        <T kind="heading">Bring your Hevy history</T>
        <T kind="muted">In Hevy: Profile → Settings → Export &amp; import data → Export workouts. Then pick that CSV file here. It is read on this phone and never uploaded.</T>
        <T kind="muted">Running the import again is safe: workouts already imported are skipped.</T>
        <Button kind="primary" label="Choose CSV file" busy={busy} onPress={pick} />
      </Card>
      {error ? (
        <Card>
          <T kind="body" style={{ color: t.colors.danger }}>
            {error}
          </T>
        </Card>
      ) : null}
      {report ? (
        <Card>
          <T kind="heading">Import finished</T>
          <T kind="body">{report.imported} workouts imported</T>
          <T kind="body">{report.skipped} skipped (already imported)</T>
          <T kind="body">{report.newExercises} exercises created</T>
          <T kind="body">
            {report.routines.length} routines created{report.routines.length ? `: ${report.routines.join(', ')}` : ''}
          </T>
          <T kind="body">{report.failed.length} failed</T>
          {report.failed.map((f) => (
            <T key={f.title + f.startTime} kind="small" style={{ color: t.colors.danger }}>
              {f.title} ({f.startTime}): {f.reason}
            </T>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
