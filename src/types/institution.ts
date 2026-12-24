/**
 * `/v1/social/institutions`: colleges and schools. Ruxstar checks each institution and each representative; verified
 * representatives run the page, its clubs and its students. Amounts are paise; months are India's `YYYY-MM`.
 */
import type { PostPhoto } from './social';

/** `coaching` is a coaching institute; `other` any other place of learning. */
export type InstitutionType = 'school' | 'college' | 'university' | 'coaching' | 'other';
/** `pending` waits for Ruxstar. Only `verified` institutions are public, take students and earn a share. */
export type InstitutionStatus = 'pending' | 'verified' | 'rejected' | 'suspended';
export type RepStatus = 'pending' | 'verified' | 'rejected' | 'revoked';

export interface InstitutionCard {
  id: string;
  name: string;
  type: InstitutionType;
  city: string;
  logo: PostPhoto | null;
  status: InstitutionStatus;
  /** Its college community, made when Ruxstar verifies it. Null before. */
  communityId: string | null;
}

/** You at an institution: as its representative, as its student, and your last turned-down request to join. */
export interface InstitutionMe {
  /** Only verified representatives manage the page. */
  representative: RepStatus | null;
  /** `active`: you are its linked student. */
  student: 'requested' | 'active' | null;
  /** Your latest request to join was turned down. Null once you ask again or were linked since. */
  studentRejection: { reason: string | null; at: string } | null;
}

export interface Institution extends InstitutionCard {
  address: string;
  about: string;
  website: string | null;
  registrationNo: string | null;
  cover: PostPhoto | null;
  /** Why Ruxstar turned it down or put it on hold. */
  reason: string | null;
  studentCount: number;
  clubCount: number;
  me: InstitutionMe;
  createdAt: string;
}

export interface MyInstitutions {
  /** The one institution you are a linked student of. */
  student: { institution: InstitutionCard; since: string; rollNo: string | null; course: string | null; year: number | null } | null;
  requests: { id: string; institution: InstitutionCard; requestedAt: string }[];
  representing: { institution: InstitutionCard; status: RepStatus }[];
  /** Up to 5 institutions that turned down your latest request to join, most recent first. */
  turnedDown: { id: string; institution: InstitutionCard; reason: string | null; decidedAt: string }[];
}

export interface InstitutionFilters {
  /** Names starting with this. */
  q?: string;
  city?: string;
  type?: InstitutionType;
}

/** Photo ids come from `SocialService.uploadPhoto`. Only the Ruxstar team sees the proof. */
export interface InstitutionCreate {
  name: string;
  type: InstitutionType;
  city: string;
  address: string;
  about?: string;
  website?: string;
  registrationNo?: string;
  logoId?: string;
  coverId?: string;
  designation: string;
  officialEmail?: string;
  proof: string;
  proofPhotoIds?: string[];
}

/** Send only what changes. Null takes the website, registration number or a photo off. */
export interface InstitutionPatch {
  name?: string;
  type?: InstitutionType;
  city?: string;
  address?: string;
  about?: string;
  website?: string | null;
  registrationNo?: string | null;
  logoId?: string | null;
  coverId?: string | null;
}

/** An institution already on Ruxstar (waiting, verified or on hold) that a new page or a change would copy. */
export interface ExistingInstitution {
  id: string;
  name: string;
  status: InstitutionStatus;
  communityId: string | null;
}

export interface InstitutionPerson {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
}

export interface Rep {
  id: string;
  user: InstitutionPerson;
  designation: string;
  officialEmail: string | null;
  status: RepStatus;
  reason: string | null;
  createdAt: string;
}

/** Your own record as a representative, whatever Ruxstar decided. Only you and the Ruxstar team see the proof. */
export interface MyRep extends Rep {
  proof: string;
  /** No upload ids: to keep them, leave `proofPhotoIds` out when sending your proof again. */
  proofPhotos: PostPhoto[];
}

export interface RepAdd {
  userId: string;
  designation: string;
  officialEmail?: string;
  proof: string;
  proofPhotoIds?: string[];
}

/** Without `proofPhotoIds` the photos sent before stay. */
export interface RepProof {
  designation: string;
  officialEmail?: string | null;
  proof: string;
  proofPhotoIds?: string[];
}

export interface JoinBody {
  rollNo?: string;
  course?: string;
  /** Year of study, 1 to 10. */
  year?: number;
}

export type StudentLinkStatus = 'requested' | 'rejected' | 'active' | 'ended';

/** `all` is its linked and former students. */
export interface StudentFilters {
  q?: string;
  status?: 'active' | 'ended' | 'all';
}

export interface StudentLink {
  id: string;
  user: InstitutionPerson;
  rollNo: string | null;
  course: string | null;
  year: number | null;
  status: StudentLinkStatus;
  requestedAt: string;
  startAt: string | null;
  endAt: string | null;
  endReason: 'left' | 'removed' | 'switched' | null;
  reason: string | null;
}

export interface BankBody {
  holderName: string;
  accountNumber: string;
  ifsc: string;
}

export interface InstitutionEarnings {
  balance: {
    /** Shares booked this month, and ticket money of its communities' events not over yet. Can be below zero after a refund. */
    pending: number;
    /** From closed months and ended events, not paid yet. */
    available: number;
    paidOut: number;
  };
  /** Its share of Ruxstar's commission, never of the platform fee. */
  sharePercent: number;
  /** Days from a student's first link that their purchases earn a share. */
  windowDays: number;
  bank: { holderName: string; last4: string; ifsc: string } | null;
}

export interface StatementTotals {
  shares: number;
  clawbacks: number;
  /** The organiser's share of its communities' event bookings. */
  tickets: number;
  /** Shares less clawbacks, plus tickets. */
  net: number;
  count: number;
}

export interface StatementMonth {
  month: string;
  /** `closed`: its shares' net moved to the available balance. Ticket money is available as each event ends. */
  status: 'open' | 'closed';
  closedAt: string | null;
  totals: StatementTotals;
}

export interface StatementEntry {
  id: string;
  /**
   * `share`: its part of Ruxstar's commission on a student's purchase. `clawback` takes one back after a refund. `tickets`:
   * the organiser's share of a booking for one of its communities' events.
   */
  kind: 'share' | 'clawback' | 'tickets';
  /** Where the student bought: pod, events, coaching, stays, turf, shop, gigs, salon, clinic, halls, gym or grocery. */
  module: string;
  /** Minus for a clawback. */
  amount: number;
  /** Ruxstar's commission it was worked out from; on tickets, what Ruxstar kept. */
  commission: number;
  /** 0 on tickets. */
  percent: number;
  purchasedAt: string;
  at: string;
  /** On tickets: the event, the booking and the community that ran it. */
  event: { id: string; title: string; orderNo: number; community: { id: string; name: string } } | null;
}

/** Ruxstar paying the institution its available share by bank transfer. */
export interface InstitutionPayout {
  id: string;
  amount: number;
  /** The bank transfer's reference, to find it in the institution's bank statement. */
  utr: string;
  paidAt: string;
}

export interface Statement extends StatementMonth {
  entries: StatementEntry[];
}

export type AmbassadorPosition = 'campus_lead' | 'community_lead' | 'content_creator' | 'business_lead' | 'event_lead';
/** `applied` waits for Ruxstar; `ended` when they stopped being a linked student. */
export type AmbassadorStatus = 'applied' | 'approved' | 'rejected' | 'withdrawn' | 'removed' | 'ended';

/** One of a verified college's campus ambassadors; one person per position. */
export interface Ambassador {
  position: AmbassadorPosition;
  user: InstitutionPerson;
}

/** A linked student's application to be a campus ambassador, backed by its representatives and decided by Ruxstar. */
export interface AmbassadorApplication {
  id: string;
  position: AmbassadorPosition;
  user: InstitutionPerson;
  pitch: string;
  status: AmbassadorStatus;
  endorsements: { user: InstitutionPerson; at: string }[];
  /** Ruxstar's reason for turning it down or removing them. */
  reason: string | null;
  decidedAt: string | null;
  endedAt: string | null;
  createdAt: string;
}

export interface AmbassadorApply {
  position: AmbassadorPosition;
  /** 20 to 600 characters. */
  pitch: string;
}

/**
 * `draft` while Ruxstar prepares it; `ready` waits for the college's verified representatives; `changes` after they asked
 * for some; `approved` posted its announcement in the college community.
 */
export type WelcomeKitStatus = 'draft' | 'ready' | 'changes' | 'approved';

/** What Ruxstar sends a newly verified college: a QR code to its community, a welcome announcement, a poster and a reel. */
export interface WelcomeKit {
  institutionId: string;
  communityId: string;
  /** The college community's web link the QR code opens. */
  link: string;
  /** A PNG to print for the campus. */
  qr: { url: string; width: number };
  announcement: string;
  poster: PostPhoto | null;
  reelUrl: string | null;
  status: WelcomeKitStatus;
  /** What the representatives asked to change. */
  note: string | null;
  sentAt: string | null;
  decidedBy: InstitutionPerson | null;
  decidedAt: string | null;
  /** The announcement, once approved. */
  postId: string | null;
  updatedAt: string;
}