import type { Ambassador, InstitutionMe, InstitutionPerson, InstitutionStatus, InstitutionType, JoinBody } from './institution';
import type { Author, PostPhoto } from './social';

/** Admins run a community; posters may post in it; members read it. */
export type CommunityRole = 'admin' | 'poster' | 'member';

/**
 * `general`: anyone starts and joins one. `college`: a verified institution's own community; its admins are the
 * institution's verified representatives and its members its linked students. `club`: one inside a college's, only for
 * its students and representatives.
 */
export type CommunityKind = 'general' | 'college' | 'club';

/** The institution behind a college community. `suspended` is on hold: no one joins and no clubs start. */
export interface CollegeInfo {
  institutionId: string;
  type: InstitutionType;
  city: string;
  address?: string;
  website?: string | null;
  status: InstitutionStatus;
  logo: PostPhoto | null;
  cover: PostPhoto | null;
  studentCount: number;
  clubCount: number;
  me: InstitutionMe;
}

/** A public community: anyone reads it, admins and granted posters post. */
export interface Community {
  id: string;
  name: string;
  slug: string;
  about: string;
  memberCount: number;
  /** Null when you are not in it. */
  myRole: CommunityRole | null;
  kind: CommunityKind;
  /** The institution of a college community or a club. */
  institutionId: string | null;
  /** A club's college community. */
  parent: { id: string; name: string; slug: string } | null;
  /** Only on a college community. */
  college: CollegeInfo | null;
  /** A college's campus ambassadors, in position order; empty elsewhere. */
  ambassadors: Ambassador[];
  /** A club's admins, up to 6; empty elsewhere. */
  admins?: InstitutionPerson[];
  createdAt: string;
}

/** Joining a college community asks to be linked as its student, with these optional details. */
export type CommunityJoinBody = JoinBody;

export interface CommunityJoinResult extends Community {
  /** True while a college's representatives haven't answered your request to be its student. */
  requested: boolean;
}

export interface CommunityMember extends Author {
  role: CommunityRole;
  joinedAt: string;
}

export type ClubProposalStatus = 'pending' | 'approved' | 'rejected';

/** A linked student's idea for a club in their college community, which its verified representatives approve or turn down. */
export interface ClubProposal {
  id: string;
  /** The college community. */
  communityId: string;
  name: string;
  about: string;
  status: ClubProposalStatus;
  proposer: InstitutionPerson;
  /** Who runs the club, once approved. */
  head: InstitutionPerson | null;
  /** The club made from it, once approved. */
  club: { id: string; name: string; slug: string } | null;
  /** Why the representatives turned it down, when they said. */
  reason: string | null;
  decidedAt: string | null;
  createdAt: string;
}

/** All a college gave a club, what it spent and what is left, in paise. A record: no money moves through Ruxstar. */
export interface ClubBudget {
  budget: number;
  spent: number;
  /** Below zero when the club spent more than it was given. */
  left: number;
  /** You are one of the college's verified representatives. */
  canGive: boolean;
}

export interface ClubMoney {
  id: string;
  kind: 'budget' | 'spent';
  amount: number;
  note: string;
  by: InstitutionPerson;
  at: string;
  canRemove: boolean;
}

export interface ClubProposalBody {
  name: string;
  about?: string;
}