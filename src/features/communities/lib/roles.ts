import { compactCount } from '@/lib/time';
import type { Community, CommunityRole } from '@/types/community';

export const ROLE_LABEL: Record<CommunityRole, string> = { admin: 'Admin', poster: 'Can post', member: 'Member' };

/** Admins and the members they let post can post; everyone else reads. */
export const canPost = (role: CommunityRole | null | undefined) => role === 'admin' || role === 'poster';

export const membersLabel = (count: number) => `${compactCount(count)} ${count === 1 ? 'member' : 'members'}`;

/** What an admin can change someone with `role` to, in the order the menu shows them. */
export const roleChanges = (role: CommunityRole): { role: CommunityRole; title: string }[] =>
  (
    [
      { role: 'admin', title: 'Make admin' },
      { role: 'poster', title: 'Let them post' },
      { role: 'member', title: role === 'admin' ? 'Remove as admin' : 'Stop them posting' },
    ] as const
  ).filter((c) => c.role !== role);

/** The leave confirmation. A last member who is the admin closes the community by leaving. */
export function leaveCopy(community: Pick<Community, 'myRole' | 'memberCount'>): { title: string; message: string; confirm: string } {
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
