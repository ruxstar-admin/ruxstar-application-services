/**
 * Certificates an institution's verified representatives issue to its students, now or before, from one of its issuers
 * (a department or a club). Students choose which to show on their profile; anyone checks one by its credential ID.
 */
import type { InstitutionPerson } from './institution';
import type { PostPhoto } from './social';

/** A revoked certificate leaves the student's profile, and checks of its credential ID say so. It can't be undone. */
export type CertificateStatus = 'valid' | 'revoked';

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
export interface IssuedCertificate extends CertificateCard {
  student: InstitutionPerson;
  shown: boolean;
  status: CertificateStatus;
  revokedAt: string | null;
  revokeReason: string | null;
  createdAt: string;
}

/** Checking a credential ID; no sign-in needed. */
export interface CertificateCheck {
  credentialId: string;
  status: CertificateStatus;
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
  /** 3 to 120 characters. */
  title: string;
  /** Up to 1000 characters. */
  description?: string;
  /** `YYYY-MM-DD`, today or before (India's date). */
  issuedOn: string;
  /** A picture of the certificate uploaded with POST /social/media; PDFs aren't taken. */
  fileId?: string;
}
