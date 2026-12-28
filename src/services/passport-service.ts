import { apiDelete, apiGet, apiGetBytes, apiGetPage, apiPatch, apiPost, apiPostBytes, type WriteOptions } from '@/lib/api-client';
import { FILE_TIMEOUT_MS, uploadBody, uploadOptions, type PickedFile } from '@/lib/private-file';
import type { CertificateStatus, RecordKind } from '@/types/certificate';
import type { MyEnrolment, MyEnrolments } from '@/types/institution';
import type {
  JourneyFilter,
  JourneyItem,
  PassportEntry,
  PassportEntryCreate,
  PassportEntryPatch,
  PassportFile,
  PassportOverview,
  PassportPrivacy,
  PassportRecord,
  PassportVisibility,
  PublicPassport,
} from '@/types/passport';

const PASSPORT = '/v1/social/me/passport';
const entryPath = (id: string) => `${PASSPORT}/entries/${encodeURIComponent(id)}`;
const recordPath = (id: string) => `${PASSPORT}/records/${encodeURIComponent(id)}`;
const collegePath = (id: string) => `${PASSPORT}/institutions/${encodeURIComponent(id)}`;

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

  upload: async (token: string, file: PickedFile, options: WriteOptions) =>
    apiPostBytes<PassportFile>(`${PASSPORT}/files`, await uploadBody(file), token, uploadOptions(file, options)),
  /** Needs the owner's sign-in; there is no link to it. */
  file: (token: string, entryId: string) => apiGetBytes(`${entryPath(entryId)}/file`, token, { timeoutMs: FILE_TIMEOUT_MS }),

  /** What your colleges issued you, newest first, revoked ones included. */
  records: (token: string, filter: { kind?: RecordKind; status?: CertificateStatus } = {}, cursor?: string) =>
    apiGetPage<PassportRecord>(`${PASSPORT}/records`, token, { ...filter, cursor }),
  record: (token: string, id: string) => apiGet<PassportRecord>(recordPath(id), token),
  /** Its private PDF. */
  recordFile: (token: string, id: string) => apiGetBytes(`${recordPath(id)}/file`, token, { timeoutMs: FILE_TIMEOUT_MS }),

  /** Your college now, your open requests, and colleges you left or that turned you down. */
  colleges: (token: string) => apiGet<MyEnrolments>(`${PASSPORT}/institutions`, token),
  /** The college stops seeing your details; you stay its student. Can't be given again here. */
  withdrawConsent: (token: string, institutionId: string, options: WriteOptions) =>
    apiPost<MyEnrolment>(`${collegePath(institutionId)}/withdraw-consent`, {}, token, options),
  /** Ends your link now, with its access and its share of new purchases. Records it issued stay yours. */
  exitCollege: (token: string, institutionId: string, graduated: boolean, options: WriteOptions) =>
    apiPost<{ alreadyEnded: boolean; link: MyEnrolment }>(`${collegePath(institutionId)}/exit`, { graduated }, token, options),

  privacy: (token: string) => apiGet<PassportPrivacy>(`${PASSPORT}/privacy`, token),
  setVisibility: (token: string, visibility: PassportVisibility) => apiPatch<PassportPrivacy>(`${PASSPORT}/privacy`, { visibility }, token),

  /** What someone shares, by username or user id. */
  ofUser: (token: string, ref: string) => apiGet<PublicPassport>(`/v1/social/users/${encodeURIComponent(ref)}/passport`, token),
};
