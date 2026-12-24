import { apiGet, apiGetPage, apiPatch, apiPost, type WriteOptions } from '@/lib/api-client';
import type {
  CertificateCheck,
  CertificateIssue,
  CertificateIssuer,
  CertificateStatus,
  IssuedCertificate,
  IssuerCreate,
  IssuerPatch,
  MyCertificate,
} from '@/types/certificate';

const institution = (id: string) => `/v1/social/institutions/${encodeURIComponent(id)}`;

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
  /** Newest first; for one student with `userId`. */
  issued: (token: string, id: string, filters: { userId?: string; status?: CertificateStatus }, cursor?: string) =>
    apiGetPage<IssuedCertificate>(`${institution(id)}/certificates`, token, { userId: filters.userId, status: filters.status, cursor }),
  /** `reason` is 3 to 300 characters. Can't be undone. */
  revoke: (token: string, id: string, certificateId: string, reason: string, options: WriteOptions) =>
    apiPost<IssuedCertificate>(`${institution(id)}/certificates/${encodeURIComponent(certificateId)}/revoke`, { reason }, token, options),

  /** Yours, newest first, shown on your profile or not. */
  mine: (token: string, cursor?: string) => apiGetPage<MyCertificate>('/v1/social/me/certificates', token, { cursor }),
  setShown: (token: string, id: string, shown: boolean) => apiPatch<MyCertificate>(`/v1/social/me/certificates/${encodeURIComponent(id)}`, { shown }, token),

  /** NOT_FOUND when no certificate has that credential ID. */
  verify: (token: string, credentialId: string) => apiGet<CertificateCheck>(`/v1/social/certificates/verify/${encodeURIComponent(credentialId.trim())}`, token),
};
