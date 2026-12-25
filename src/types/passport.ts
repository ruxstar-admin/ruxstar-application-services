/**
 * Student Passport (`/v1/social/me/passport`): entries a student writes about themselves, next to records a verified
 * institution issued. Private by default; other people only ever get what `PublicPassport` carries.
 */
import type { CertificateCard, CertificateStatus } from './certificate';

export type PassportSection = 'education' | 'career' | 'skills' | 'achievements' | 'projects' | 'portfolio';

/** `self_added` is written by the student; `institution_verified` was issued by a verified institution. */
export type PassportVerification = 'self_added' | 'institution_verified';

/** `private` hides every entry from other people; `selected` shows only entries marked `shown`. */
export type PassportVisibility = 'private' | 'selected';

export interface PassportAttachment {
  name: string;
  contentType: 'application/pdf' | 'image/jpeg' | 'image/png';
  bytes: number;
}

/** An uploaded file, waiting to be sent by id with an entry. */
export interface PassportFile extends PassportAttachment {
  id: string;
}

/** An entry as other people may see it: no attachment and no `shown`. */
export interface PublicPassportEntry {
  id: string;
  section: PassportSection;
  title: string;
  organization: string | null;
  subtitle: string | null;
  /** Empty when none. */
  description: string;
  /** `YYYY-MM-DD`. */
  startDate: string | null;
  /** `YYYY-MM-DD`; always null while `ongoing`. */
  endDate: string | null;
  ongoing: boolean;
  url: string | null;
  tags: string[];
  verification: 'self_added';
}

/** One of your own entries. */
export interface PassportEntry extends PublicPassportEntry {
  /** Only you can open it, even when the entry is shown. */
  attachment: PassportAttachment | null;
  /** Other people see it only when the passport's visibility is also `selected`. */
  shown: boolean;
  createdAt: string;
  updatedAt: string;
}

/** A certificate your college issued, revoked ones included. */
export interface PassportRecord extends CertificateCard {
  verification: 'institution_verified';
  section: PassportSection;
  status: CertificateStatus;
  shown: boolean;
  revokedAt: string | null;
  revokeReason: string | null;
  createdAt: string;
}

/** One line of My Journey: an `entry` of yours or a `record` from an institution. */
export interface JourneyItem {
  id: string;
  itemType: 'entry' | 'record';
  verification: PassportVerification;
  section: PassportSection;
  title: string;
  organization: string | null;
  subtitle: string | null;
  /** `YYYY-MM-DD` it is sorted by; the day it was added when it has no dates of its own. */
  date: string;
  startDate: string | null;
  endDate: string | null;
  ongoing: boolean;
  status: 'active' | 'valid' | 'revoked';
  /** Set on records. */
  credentialId: string | null;
  shown: boolean;
  hasAttachment: boolean;
  createdAt: string;
}

export interface PassportPrivacy {
  visibility: PassportVisibility;
  /** null until it is first changed. */
  updatedAt: string | null;
}

export interface PassportOverview {
  privacy: PassportPrivacy;
  counts: Record<PassportSection, number> & { verifiedRecords: number; total: number };
  sections: Record<PassportSection, PassportEntry[]>;
  verifiedRecords: PassportRecord[];
  timeline: JourneyItem[];
}

export interface PublicPassport {
  visibility: PassportVisibility;
  /** Empty whenever `visibility` is `private`. */
  entries: PublicPassportEntry[];
  /** Certificates they show on their profile, whatever `visibility` is. */
  certificates: CertificateCard[];
}

/** What a student writes. Title is 2 to 120 characters, organization and subtitle up to 120, description up to 2000. */
export interface PassportEntryFields {
  section: PassportSection;
  title: string;
  organization: string | null;
  subtitle: string | null;
  description: string;
  startDate: string | null;
  endDate: string | null;
  ongoing: boolean;
  /** http or https, up to 500 characters. */
  url: string | null;
  /** Up to 15, each up to 40 characters. */
  tags: string[];
}

export type PassportEntryCreate = PassportEntryFields & { attachmentId?: string };

/** Only what changes, and at least one field. `attachmentId: null` removes the file. */
export type PassportEntryPatch = Partial<PassportEntryFields> & { attachmentId?: string | null; shown?: boolean };

export interface JourneyFilter {
  section?: PassportSection;
  verification?: PassportVerification;
}
