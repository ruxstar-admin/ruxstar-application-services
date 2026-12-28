import { File } from 'expo-file-system';
import type { WriteOptions } from './api-client';

/** Files can be 15 MB, so a slow connection gets longer than other requests. */
export const FILE_TIMEOUT_MS = 3 * 60_000;

/** A picked file. On web the picker hands over the browser's file itself, which has no path to read. */
export interface PickedFile {
  uri: string;
  name: string;
  type: 'application/pdf' | 'image/jpeg' | 'image/png';
  blob?: Blob;
}

/** The file's bytes, to send as the request's body. */
export const uploadBody = async (file: PickedFile) => ({
  data: file.blob ? new Uint8Array(await file.blob.arrayBuffer()) : await new File(file.uri).bytes(),
  type: file.type,
});

/** The API stores the name as sent, so it goes as plain ASCII rather than URI-encoded. */
export const uploadOptions = (file: PickedFile, options: WriteOptions) => ({
  headers: { 'X-File-Name': file.name.replace(/[^\w.\- ()]/g, '_'), ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}) },
  timeoutMs: FILE_TIMEOUT_MS,
});
