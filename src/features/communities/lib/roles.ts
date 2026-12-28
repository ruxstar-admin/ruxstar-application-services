import { EXIT_WARNING } from '@/features/institutions/lib/enrolment';
import { TYPE_LABEL } from '@/features/institutions/lib/institution';
import { compactCount } from '@/lib/time';
import type { ClubProposalStatus, Community, CommunityKind, CommunityRole } from '@/types/community';

export const ROLE_LABEL: Record<CommunityRole, string> = { admin: 'Admin', poster: 'Can post', member: 'Member' };

export const KIND_LABEL: Record<CommunityKind, string> = { general: 'Community', college: 'College', club: 'Club' };

/** Admins and the members they let post can post; everyone else reads. */
export const canPost = (role: CommunityRole | null | undefined) => role === 'admin' || role === 'poster';

/** Admins and posters run a community's events: make, publish, cancel, see attendees and check people in. */
export const runsEvents = canPost;

export const membersLabel = (count: number) => `${compactCount(count)} ${count === 1 ? 'member' : 'members'}`;

/** "College · Warangal · 1.2K members", "Club · GDC Warangal · 40 members", or the members alone. */
export function communityLine(c: Pick<Community, 'kind' | 'memberCount' | 'parent' | 'college'>) {
  const members = membersLabel(c.memberCount);
  if (c.kind === 'college' && c.college) return `${TYPE_LABEL[c.college.type]} · ${c.college.city} · ${members}`;
  if (c.kind === 'club') return [KIND_LABEL.club, c.parent?.name, members].filter(Boolean).join(' · ');
  return members;
}

/**
 * What an admin can change someone with `role` to, in the order the menu shows them. A college's admins are its verified
 * representatives, so there no one becomes or stops being an admin here.
 */
export const roleChanges = (role: CommunityRole, kind: CommunityKind = 'general'): { role: CommunityRole; title: string }[] =>
  (
    [
      { role: 'admin', title: 'Make admin' },
      { role: 'poster', title: 'Let them post' },
      { role: 'member', title: role === 'admin' ? 'Remove as admin' : 'Stop them posting' },
    ] as const
  ).filter((c) => c.role !== role && (kind !== 'college' || (role !== 'admin' && c.role !== 'admin')));

/** A college's admins are its representatives: Ruxstar takes that away, not its admins. */
export const canRemove = (role: CommunityRole, kind: CommunityKind) => !(kind === 'college' && role === 'admin');

/** Admins change a community's name and about; a college takes both from its institution's page. */
export const canEditHere = (c: Pick<Community, 'myRole' | 'kind'>) => c.myRole === 'admin' && c.kind !== 'college';

/**
 * Where you stand in a community, for its top. `join`: anyone joins a general one. `ask`: a college takes you once its
 * representatives link you as its student. `asked`: that request waits. `club`: only its college's students and
 * representatives join. `held`: Ruxstar has the college on hold. `in`: you are a member.
 */
export type Place = 'in' | 'join' | 'ask' | 'asked' | 'club' | 'held';

export function placeIn(c: Pick<Community, 'myRole' | 'kind' | 'college'>): Place {
  if (c.myRole) return 'in';
  if (c.kind === 'college') {
    if (c.college?.status === 'suspended') return 'held';
    if (c.college?.me.student === 'requested') return 'asked';
    return 'ask';
  }
  return c.kind === 'club' ? 'club' : 'join';
}

/** You can leave unless you are a college's admin as its representative; asking to join can be taken back the same way. */
export function canLeave(c: Pick<Community, 'myRole' | 'kind' | 'college'>) {
  if (c.kind === 'college') return c.college?.me.student === 'requested' || (c.myRole !== null && c.myRole !== 'admin');
  return c.myRole !== null;
}

/** The leave confirmation. A last member who is the admin closes the community by leaving; a student leaves the college. */
export function leaveCopy(community: Pick<Community, 'myRole' | 'memberCount' | 'kind' | 'college'>): { title: string; message: string; confirm: string } {
  if (community.kind === 'college') {
    return community.college?.me.student === 'requested' && !community.myRole
      ? { title: 'Take back your request?', message: 'Its representatives won’t see it any more. You can ask again.', confirm: 'Take it back' }
      : {
          title: 'Leave this college?',
          message: `You stop being its linked student and leave its clubs too. ${EXIT_WARNING}`,
          confirm: 'Leave',
        };
  }
  if (community.myRole === 'admin' && community.memberCount <= 1) {
    return {
      title: 'Close this community?',
      message: 'You are its only member, so leaving closes it. Its name stays taken and no one can join it again.',
      confirm: 'Leave and close',
    };
  }
  return {
    title: 'Leave this community?',
    message:
      community.myRole === 'admin'
        ? 'If you are its only admin, make someone else an admin first. You can join again later.'
        : 'Its posts stay public. You can join again later.',
    confirm: 'Leave',
  };
}

/** A college's verified representatives start its clubs, unless Ruxstar has it on hold. */
export const canStartClub = (c: Pick<Community, 'kind' | 'college'>) =>
  c.kind === 'college' && c.college?.me.representative === 'verified' && c.college.status === 'verified';

const representsIt = (c: Pick<Community, 'kind' | 'college'>) => c.kind === 'college' && c.college?.me.representative === 'verified';

/** A verified college's linked students propose clubs; its representatives start them instead. */
export const canProposeClub = (c: Pick<Community, 'kind' | 'college'>) =>
  c.kind === 'college' && c.college?.status === 'verified' && c.college.me.student === 'active' && !representsIt(c);

/** Its verified representatives answer every club proposal; its students see their own. */
export const seesClubProposals = (c: Pick<Community, 'kind' | 'college'>) =>
  c.kind === 'college' && (representsIt(c) || c.college?.me.student === 'active');

/** Who a club's college's verified representatives can make its heads: its admins, 1 to 5 of them. */
export const MAX_HEADS = 5;

export const PROPOSAL_STATUS: Record<ClubProposalStatus, { label: string; tone: 'warning' | 'success' | 'error' }> = {
  pending: { label: 'Waiting', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Turned down', tone: 'error' },
};

/** The heads after adding or taking off one person, kept in order, never more than five. */
export function toggleHead<T extends { id: string }>(heads: T[], person: T): T[] {
  if (heads.some((h) => h.id === person.id)) return heads.filter((h) => h.id !== person.id);
  return heads.length >= MAX_HEADS ? heads : [...heads, person];
}

/** The sections of a community's page. Clubs only in a college; Manage for a college's representatives. */
export type CommunityTab = 'posts' | 'announcements' | 'events' | 'clubs' | 'about' | 'manage';

export function tabsOf(c: Pick<Community, 'kind' | 'college'>): { key: CommunityTab; label: string }[] {
  const college = c.kind === 'college';
  return [
    { key: 'posts' as const, label: 'Posts' },
    { key: 'announcements' as const, label: 'Announcements' },
    { key: 'events' as const, label: 'Events' },
    ...(college ? [{ key: 'clubs' as const, label: 'Clubs' }] : []),
    { key: 'about' as const, label: 'About' },
    ...(college && c.college?.me.representative ? [{ key: 'manage' as const, label: 'Manage' }] : []),
  ];
}
