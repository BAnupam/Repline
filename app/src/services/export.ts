/** Export the journal as one JSON file via the share sheet (spec §3.8). Keys are in SecureStore, never in the export. */
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { Ctx } from '@/data/context';
import { buildExport } from '@/data/repos/export';
import { toLocalDate } from '@/domain/dates';

export async function exportJournal(ctx: Ctx) {
  const data = buildExport(ctx, Constants.expoConfig?.version ?? '0.0.0');
  const file = new File(Paths.cache, `repline-export-${toLocalDate(ctx.now())}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(data));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this phone.');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export Repline journal' });
}
