/**
 * Meal photo handling (spec §3.5): ≤1024 px JPEG for the AI call, kept in cache until the estimate is done;
 * ≤256 px thumbnail kept with the meal. The original photo is never stored.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

async function resized(uri: string, longest: number, compress: number) {
  const ctx = ImageManipulator.manipulate(uri);
  const probe = await ctx.renderAsync();
  const landscape = probe.width >= probe.height;
  const needs = Math.max(probe.width, probe.height) > longest;
  const out = needs ? await ImageManipulator.manipulate(uri).resize(landscape ? { width: longest } : { height: longest }).renderAsync() : probe;
  return out.saveAsync({ format: SaveFormat.JPEG, compress });
}

function dir(parent: Directory, name: string) {
  const d = new Directory(parent, name);
  if (!d.exists) d.create({ intermediates: true });
  return d;
}

/** Returns paths (file URIs) for the AI copy (cache) and the thumbnail (documents). */
export async function preparePhoto(uri: string, id: string): Promise<{ requestPath: string; thumbPath: string }> {
  const [big, small] = await Promise.all([resized(uri, 1024, 0.8), resized(uri, 256, 0.7)]);
  const requestFile = new File(dir(Paths.cache, 'meal-requests'), `${id}.jpg`);
  const thumbFile = new File(dir(Paths.document, 'meal-thumbs'), `${id}.jpg`);
  for (const [src, dest] of [
    [big.uri, requestFile],
    [small.uri, thumbFile],
  ] as const) {
    if (dest.exists) dest.delete();
    await new File(src).move(dest);
  }
  return { requestPath: requestFile.uri, thumbPath: thumbFile.uri };
}

export async function readBase64(path: string): Promise<string | null> {
  const f = new File(path);
  return f.exists ? f.base64() : null;
}

export function removeFile(path: string | null | undefined) {
  if (!path) return;
  try {
    const f = new File(path);
    if (f.exists) f.delete();
  } catch {
    // Best effort: a leftover cache file is harmless.
  }
}
