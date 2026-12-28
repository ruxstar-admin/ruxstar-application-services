/**
 * Certificates an institution's verified representatives issue to its students, now or before, from one of its issuers
 * (a department or a club). Students choose which to show on their profile; anyone checks one by its credential ID.
 */
import type { InstitutionPerson } from './institution';
import type { PostPhoto } from './social';

/** A revoked certificate leaves the student's profile, and checks of its credential ID say so. It can't be undone. */
export type CertificateStatus = 'valid' | 'revoked';

/** What an institution issues: all four are kept the same way and checked by credential ID. */
export type RecordKind = 'certificate' | 'marksheet' | 'achievement' | 'academic_review';

export interface SubjectMark {
  name: string;
  score: string;
  maxScore: string | null;
  grade: string | null;
}

/** Scores are text, so "78", "8.4 CGPA" and "Absent" all fit. */
export interface RecordMarks {
  score: string;
  maxScore: string | null;
  grade: string | null;
  /** 0 to 100. */
  percentage: number | null;
  /** Up to 30. */
  subjects: SubjectMark[];
}

/** A private PDF; only the student, the college and people the student shares it with can read it. */
export interface RecordPdf {
  name: string;
  contentType: 'application/pdf';
  bytes: number;
}

/** What a record said at one version. */
export interface RecordSnapshot {
  kind: RecordKind;
  title: string;
  description: string;
  issuedOn: string;
  period: string | null;
  eventOrCourse: string | null;
  marks: RecordMarks | null;
  feedback: string | null;
  hasPhoto: boolean;
  hasPdf: boolean;
}

export interface RecordVersion {
  version: number;
  action: 'issued' | 'corrected' | 'revoked';
  reason: string | null;
  actor: InstitutionPerson;
  at: string;
  snapshot: RecordSnapshot;
}

/** The private part of a record: never on a public profile or in a credential check. */
export interface RecordDetails {
  /** Like "Semester 4" or "2025-26". */
  period: string | null;
  eventOrCourse: string | null;
  marks: RecordMarks | null;
  /** Written for the student. */
  feedback: string | null;
  pdf: RecordPdf | null;
  /** 1 when issued; each correction adds one. */
  version: number;
  versions: RecordVersion[];
}

/** Who issues an institution's certificates, by name; unique in the institution. */
export interface CertificateIssuer {
  id: string;
  name: string;
  logo: PostPhoto | null;
  createdAt: string;
}

/** A certificate as anyone may see it, like on a profile. */
export interface CertificateCard {
  id: string;
  /** Public, like RX-7K2M-9QHD-W4TP. */
  credentialId: string;
  kind: RecordKind;
  title: string;
  /** Empty when none. */
  description: string;
  /** `YYYY-MM-DD`. */
  issuedOn: string;
  /** A picture of the certificate. */
  file: PostPhoto | null;
  /** Its name when issued; renaming the issuer later doesn't change it. */
  issuer: { id: string; name: string; logo: PostPhoto | null };
  college: { id: string; name: string };
}

/** One of your certificates; revoked ones are left out. */
export interface MyCertificate extends CertificateCard {
  /** On your public profile. New ones start hidden. */
  shown: boolean;
}

/** A certificate as the institution's representatives see it. */
export interface IssuedCertificate extends CertificateCard, RecordDetails {
  student: InstitutionPerson;
  /** For the college only; the student never gets them. */
  internalNotes: string | null;
  /** It is in the student's passport as soon as it is issued. */
  deliveryStatus: 'delivered';
  shown: boolean;
  status: CertificateStatus;
  revokedAt: string | null;
  revokeReason: string | null;
  createdAt: string;
}

/** Checking a credential ID; no sign-in needed. */
export interface CertificateCheck {
  credentialId: string;
  kind: RecordKind;
  status: CertificateStatus;
  version: number;
  title: string;
  description: string;
  student: { name: string; username: string | null };
  college: { id: string; name: string };
  issuer: { name: string; logo: PostPhoto | null };
  issuedOn: string;
  revokedAt: string | null;
}

/** `name` is 2 to 80 characters; `logoId` a photo uploaded with POST /social/media. */
export interface IssuerCreate {
  name: string;
  logoId?: string;
}

/** `logoId: null` removes the logo. */
export interface IssuerPatch {
  name?: string;
  logoId?: string | null;
}

export interface CertificateIssue {
  issuerId: string;
  /** One of the institution's students, now or before. */
  userId: string;
  kind: RecordKind;
  /** 3 to 120 characters. */
  title: string;
  /** Up to 1000 characters. */
  description?: string;
  /** `YYYY-MM-DD`, today or before (India's date). */
  issuedOn: string;
  /** Up to 80 characters. */
  period?: string;
  /** Up to 120 characters. */
  eventOrCourse?: string;
  marks?: RecordMarks;
  /** Up to 2000 characters, shared with the student. */
  feedback?: string;
  /** Up to 2000 characters, never shared with the student. */
  internalNotes?: string;
  /** A picture of it uploaded with POST /social/media. */
  fileId?: string;
  /** A PDF uploaded with `CertificateService.uploadPdf`. */
  pdfFileId?: string;
}

/** Only what changes, with a reason (5 to 300 characters) kept in its history. Null clears a field. */
export interface CertificateCorrection {
  reason: string;
  kind?: RecordKind;
  title?: string;
  description?: string;
  issuedOn?: string;
  period?: string | null;
  eventOrCourse?: string | null;
  marks?: RecordMarks | null;
  feedback?: string | null;
  internalNotes?: string | null;
  fileId?: string | null;
  pdfFileId?: string | null;
}

/** What issuing would do, before anything is sent to the student. */
export interface CertificatePreview {
  recipient: InstitutionPerson;
  issuer: { id: string; name: string; logo: PostPhoto | null };
  college: { id: string; name: string };
  studentVisible: RecordSnapshot & { pdfName: string | null };
  internalNotes: string | null;
  /** The same record was already issued to them. */
  duplicate: boolean;
  existingRecordId: string | null;
}
