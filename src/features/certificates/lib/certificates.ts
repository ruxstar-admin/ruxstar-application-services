import type { CertificateCard, CertificateIssue, CertificateStatus } from '@/types/certificate';

export const ISSUER_MIN = 2;
export const ISSUER_MAX = 80;
export const TITLE_MIN = 3;
export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 1000;

/** Credential IDs look like RX-7K2M-9QHD-W4TP. */
const CREDENTIAL = /^RX-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/;

export const CERT_STATUS: Record<CertificateStatus, { label: string; tone: 'success' | 'error' }> = {
  valid: { label: 'Valid', tone: 'success' },
  revoked: { label: 'Revoked', tone: 'error' },
};

const IST_MS = 330 * 60_000;

/** Today's date in India, `YYYY-MM-DD`: the latest a certificate can be issued on. */
export const todayInIndia = (now = Date.now()) => new Date(now + IST_MS).toISOString().slice(0, 10);

/** A real `YYYY-MM-DD` date. */
export function realDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const real = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(real.getTime()) && real.toISOString().slice(0, 10) === day;
}

/** A real `YYYY-MM-DD` date, today in India or before. */
export const issuedOnOk = (day: string, now = Date.now()) => realDay(day) && day <= todayInIndia(now);

/** "20 Dec 2026" for `2026-12-20`, whatever the phone's time zone. */
export const dayOf = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** "NSS Unit · Govt. College · 20 Dec 2026" */
export const certificateLine = (c: Pick<CertificateCard, 'issuer' | 'college' | 'issuedOn'>) => [c.issuer.name, c.college.name, dayOf(c.issuedOn)].join(' · ');

/** Typed credential IDs, upper-cased and trimmed; null when it isn't one. */
export function credentialOf(text: string): string | null {
  const id = text.trim().toUpperCase();
  return CREDENTIAL.test(id) ? id : null;
}

export interface IssueDraft {
  issuerId: string | null;
  userId: string | null;
  title: string;
  description: string;
  issuedOn: string | null;
  fileId: string | null;
}

/** The body to issue, or null while something is missing or out of range. */
export function issueBody(d: IssueDraft, now = Date.now()): CertificateIssue | null {
  const title = d.title.trim();
  const description = d.description.trim();
  if (!d.issuerId || !d.userId || !d.issuedOn || !issuedOnOk(d.issuedOn, now)) return null;
  if (title.length < TITLE_MIN || title.length > TITLE_MAX || description.length > DESCRIPTION_MAX) return null;
  return {
    issuerId: d.issuerId,
    userId: d.userId,
    title,
    issuedOn: d.issuedOn,
    ...(description ? { description } : {}),
    ...(d.fileId ? { fileId: d.fileId } : {}),
  };
}
