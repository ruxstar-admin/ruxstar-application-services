import type { Author } from './social';

/** Admins run a community; posters may post in it; members read it. */
export type CommunityRole = 'admin' | 'poster' | 'member';

/** A public community: anyone reads and joins, admins and granted posters post. */
export interface Community {
  id: string;
  name: string;
  slug: string;
  about: string;
  memberCount: number;
  /** Null when you are not in it. */
  myRole: CommunityRole | null;
  /** A club of this institution: only its linked students and verified representatives can join. */
  institutionId: string | null;
  createdAt: string;
}

export interface CommunityMember extends Author {
  role: CommunityRole;
  joinedAt: string;
}
