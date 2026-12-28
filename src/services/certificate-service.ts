import { apiGet, apiGetBytes, apiGetPage, apiPatch, apiPost, apiPostBytes, type WriteOptions } from '@/lib/api-client';
import { FILE_TIMEOUT_MS, uploadBody, uploadOptions, type PickedFile } from '@/lib/private-file';
import type {
  CertificateCheck,
  CertificateCorrection,
  CertificateIssue,
  CertificateIssuer,
  CertificatePreview,
  CertificateStatus,
  IssuedCertificate,
  IssuerCreate,
  IssuerPatch,
  MyCertificate,
  RecordKind,
  RecordPdf,
} from '@/types/certificate';

const institution = (id: string) => `/v1/social/institutions/${encodeURIComponent(id)}`;
const record = (id: string, recordId: string) => `${institution(id)}/certificates/${encodeURIComponent(recordId)}`;

/**
 * Certificates: an institution's verified representatives manage its issuers and issue, list and revoke its certificates;
 * students show theirs on their profile; anyone checks a credential ID. Every representative write takes an idempotency key.
 */
export const CertificateService = {
  /** Its issuers by name, up to 100, in one page. */
  issuers: (token: string, id: string) => apiGetPage<CertificateIssuer>(`${institution(id)}/certificate-issuers`, token),
  addIssuer: (token: string, id: string, body: IssuerCreate, options: WriteOptions) =>
    apiPost<CertificateIssuer>(`${institution(id)}/certificate-issuers`, { ...body }, token, options),
  /** Certificates already issued keep the name they were issued under. */
  updateIssuer: (token: string, id: string, issuerId: string, body: IssuerPatch, options: WriteOptions) =>
    apiPatch<CertificateIssuer>(`${institution(id)}/certificate-issuers/${encodeURIComponent(issuerId)}`, { ...body }, token, options),

  /** Gets a public credential ID, and the student is told. It stays off their profile until they show it. */
  issue: (token: string, id: string, body: CertificateIssue, options: WriteOptions) => apiPost<IssuedCertificate>(`${institution(id)}/certificates`, { ...body }, token, options),
  /** What issuing `body` would show the student, and whether they already have it. Sends nothing. */
  preview: (token: string, id: string, body: CertificateIssue) => apiPost<CertificatePreview>(`${institution(id)}/certificates/preview`, { ...body }, token),
  /** A private PDF for a record, up to 15 MB, sent by id when issuing or correcting. */
  uploadPdf: async (token: string, id: string, file: PickedFile, options: WriteOptions) =>
    apiPostBytes<RecordPdf & { id: string }>(`${institution(id)}/certificates/files`, await uploadBody(file), token, uploadOptions(file, options)),
  /** Newest first; for one student with `userId`. */
  issued: (token: string, id: string, filters: { userId?: string; kind?: RecordKind; status?: CertificateStatus }, cursor?: string) =>
    apiGetPage<IssuedCertificate>(`${institution(id)}/certificates`, token, { userId: filters.userId, kind: filters.kind, status: filters.status, cursor }),
  one: (token: string, id: string, certificateId: string) => apiGet<IssuedCertificate>(record(id, certificateId), token),
  /** Its private PDF. */
  file: (token: string, id: string, certificateId: string) => apiGetBytes(`${record(id, certificateId)}/file`, token, { timeoutMs: FILE_TIMEOUT_MS }),
  /** Keeps its credential ID and adds a version; the student is told. A revoked one can't be corrected. */
  correct: (token: string, id: string, certificateId: string, body: CertificateCorrection, options: WriteOptions) =>
    apiPatch<IssuedCertificate>(record(id, certificateId), { ...body }, token, options),
  /** `reason` is 5 to 300 characters. Can't be undone. */
  revoke: (token: string, id: string, certificateId: string, reason: string, options: WriteOptions) =>
    apiPost<IssuedCertificate>(`${record(id, certificateId)}/revoke`, { reason }, token, options),

  /** Yours, newest first, shown on your profile or not. */
  mine: (token: string, cursor?: string) => apiGetPage<MyCertificate>('/v1/social/me/certificates', token, { cursor }),
  setShown: (token: string, id: string, shown: boolean) => apiPatch<MyCertificate>(`/v1/social/me/certificates/${encodeURIComponent(id)}`, { shown }, token),

  /** NOT_FOUND when no certificate has that credential ID. */
  verify: (token: string, credentialId: string) => apiGet<CertificateCheck>(`/v1/social/certificates/verify/${encodeURIComponent(credentialId.trim())}`, token),
};
