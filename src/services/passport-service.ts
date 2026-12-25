import { File } from 'expo-file-system';
import { apiDelete, apiGet, apiGetBytes, apiGetPage, apiPatch, apiPost, apiPostBytes, type WriteOptions } from '@/lib/api-client';
import type {
  JourneyFilter,
  JourneyItem,
  PassportAttachment,
  PassportEntry,
  PassportEntryCreate,
  PassportEntryPatch,
  PassportFile,
  PassportOverview,
  PassportPrivacy,
  PassportVisibility,
  PublicPassport,
} from '@/types/passport';

const PASSPORT = '/v1/social/me/passport';
const FILE_TIMEOUT_MS = 3 * 60_000;
const entryPath = (id: string) => `${PASSPORT}/entries/${encodeURIComponent(id)}`;

/** A picked file. On web the picker hands over the browser's file itself, which has no path to read. */
export interface PickedPassportFile {
  uri: string;
  name: string;
  type: PassportAttachment['contentType'];
  blob?: Blob;
}

/** The Student Passport: your entries, My Journey, private files and who can see what. */
export const PassportService = {
  overview: (token: string) => apiGet<PassportOverview>(PASSPORT, token),
  /** Your entries and your institutions' records together, newest first. */
  journey: (token: string, filter: JourneyFilter, cursor?: string) => apiGetPage<JourneyItem>(`${PASSPORT}/timeline`, token, { ...filter, cursor }),

  entry: (token: string, id: string) => apiGet<PassportEntry>(entryPath(id), token),
  /** Starts hidden from everyone else. */
  add: (token: string, body: PassportEntryCreate, options: WriteOptions) => apiPost<PassportEntry>(`${PASSPORT}/entries`, { ...body }, token, options),
  update: (token: string, id: string, patch: PassportEntryPatch, options: WriteOptions) => apiPatch<PassportEntry>(entryPath(id), { ...patch }, token, options),
  /** Its file goes too. */
  remove: (token: string, id: string) => apiDelete<{ done: true }>(entryPath(id), token),

  /** Sends the file's bytes. The API stores the name as sent, so it goes as plain ASCII rather than URI-encoded. */
  upload: async (token: string, file: PickedPassportFile, options: WriteOptions) => {
    const data = file.blob ? new Uint8Array(await file.blob.arrayBuffer()) : await new File(file.uri).bytes();
    return apiPostBytes<PassportFile>(`${PASSPORT}/files`, { data, type: file.type }, token, {
      headers: { 'X-File-Name': file.name.replace(/[^\w.\- ()]/g, '_'), ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}) },
      timeoutMs: FILE_TIMEOUT_MS,
    });
  },
  /** Needs the owner's sign-in; there is no link to it. */
  file: (token: string, entryId: string) => apiGetBytes(`${entryPath(entryId)}/file`, token, { timeoutMs: FILE_TIMEOUT_MS }),

  privacy: (token: string) => apiGet<PassportPrivacy>(`${PASSPORT}/privacy`, token),
  setVisibility: (token: string, visibility: PassportVisibility) => apiPatch<PassportPrivacy>(`${PASSPORT}/privacy`, { visibility }, token),

  /** What someone shares, by username or user id. */
  ofUser: (token: string, ref: string) => apiGet<PublicPassport>(`/v1/social/users/${encodeURIComponent(ref)}/passport`, token),
};
