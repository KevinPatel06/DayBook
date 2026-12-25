// Budget files in and out through the share sheet and the Files app.
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { toISODate } from '../lib/dates';
import type { OpenBudget } from './openBudget';

async function share(name: string, content: string | Uint8Array, mimeType: string, UTI: string): Promise<{ ok: boolean }> {
  // The name comes from the page; keep it a plain file name.
  const file = new File(Paths.cache, name.replace(/[/\\:]/g, '-'));
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, UTI });
  return { ok: true };
}

/** The mark at the front makes Excel read accents correctly. */
export const shareCsv = (name: string, text: string) => share(name, `\uFEFF${text}`, 'text/csv', 'public.comma-separated-values-text');

export const shareText = (name: string, text: string) => share(name, text, 'text/plain', 'public.plain-text');

export const shareBudget = (budget: OpenBudget) =>
  share(`finance-backup-${toISODate(new Date())}.db`, budget.exportBytes(), 'application/octet-stream', 'public.data');

/** Lets the owner pick a budget backup and loads it. `ok: false` when they cancel; throws when the file is no good. */
export async function restoreBudget(budget: OpenBudget): Promise<{ ok: boolean }> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return { ok: false };
  budget.importBytes(await new File(picked.assets[0].uri).bytes());
  return { ok: true };
}
