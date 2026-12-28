import { Linking, Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const UTI: Record<string, string> = { 'application/pdf': 'com.adobe.pdf', 'text/csv': 'public.comma-separated-values-text' };
const safeName = (name: string) => name.replace(/[\\/:*?"<>|]/g, '_') || 'file';

/**
 * Saves a file from a signed link into the app, then opens the share sheet to keep it in Files or Drive, send it on,
 * or print it. The link needs no sign-in, so no token leaves the app. Where there is no share sheet, the browser downloads it.
 */
export async function shareFromLink(url: string, { folder, name, mimeType }: { folder: string[]; name: string; mimeType: string }) {
  if (!(await Sharing.isAvailableAsync())) {
    await Linking.openURL(`${url}${url.includes('?') ? '&' : '?'}download=1`);
    return;
  }
  const dir = new Directory(Paths.cache, ...folder);
  dir.create({ idempotent: true, intermediates: true });
  const saved = await File.downloadFileAsync(url, new File(dir, safeName(name)), { idempotent: true });
  await Sharing.shareAsync(saved.uri, { mimeType, dialogTitle: name, UTI: UTI[mimeType] });
}

/** Writes text, such as a CSV export, to a file and opens the share sheet. False where there is no share sheet. */
export async function shareText(text: string, { name, mimeType }: { name: string; mimeType: string }): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  const file = new File(Paths.cache, safeName(name));
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name, UTI: UTI[mimeType] });
  return true;
}

/** A private picture as something an `Image` can show, without offering to save it. Call `release` when it leaves the screen. */
export function viewableImage(bytes: Uint8Array<ArrayBuffer>, contentType: string): { uri: string; release: () => void } {
  if (Platform.OS === 'web') {
    const uri = URL.createObjectURL(new Blob([bytes], { type: contentType }));
    return { uri, release: () => URL.revokeObjectURL(uri) };
  }
  const file = new File(Paths.cache, `view-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  file.create();
  file.write(bytes);
  return {
    uri: file.uri,
    release: () => {
      if (file.exists) file.delete();
    },
  };
}

/**
 * Opens the share sheet for a private file already downloaded with the owner's sign-in. The folder is emptied first, so only
 * the last file opened stays in the app's cache. On web the browser saves it. False where neither works.
 */
export async function shareBytes(bytes: Uint8Array<ArrayBuffer>, { folder, name, mimeType }: { folder: string; name: string; mimeType: string }): Promise<boolean> {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return true;
  }
  if (!(await Sharing.isAvailableAsync())) return false;
  const dir = new Directory(Paths.cache, folder);
  if (dir.exists) dir.delete();
  dir.create({ intermediates: true });
  const file = new File(dir, safeName(name));
  file.create();
  file.write(bytes);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name, UTI: UTI[mimeType] });
  return true;
}
