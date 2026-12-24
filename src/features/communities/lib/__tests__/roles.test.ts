import type { CollegeInfo, Community } from '@/types/community';
import {
  canEditHere,
  canLeave,
  canPost,
  canProposeClub,
  canRemove,
  canStartClub,
  communityLine,
  leaveCopy,
  MAX_HEADS,
  membersLabel,
  placeIn,
  roleChanges,
  runsEvents,
  seesClubProposals,
  tabsOf,
  toggleHead,
} from '../roles';

const college = (me: Partial<CollegeInfo['me']> = {}, status: CollegeInfo['status'] = 'verified'): CollegeInfo => ({
  institutionId: 'i1',
  type: 'college',
  city: 'Warangal',
  status,
  logo: null,
  cover: null,
  studentCount: 10,
  clubCount: 2,
  me: { representative: null, student: null, studentRejection: null, ...me },
});

type Shape = Pick<Community, 'myRole' | 'kind' | 'college' | 'memberCount'>;
const general = (myRole: Community['myRole'], memberCount = 5): Shape => ({ myRole, kind: 'general', college: null, memberCount });
const ofCollege = (myRole: Community['myRole'], me: Partial<CollegeInfo['me']> = {}, status?: CollegeInfo['status']): Shape => ({
  myRole,
  kind: 'college',
  college: college(me, status),
  memberCount: 10,
});

describe('community roles', () => {
  it('lets admins and posters post and run events, and no one else', () => {
    expect(canPost('admin')).toBe(true);
    expect(canPost('poster')).toBe(true);
    expect(canPost('member')).toBe(false);
    expect(canPost(null)).toBe(false);
    expect(runsEvents('poster')).toBe(true);
    expect(runsEvents('member')).toBe(false);
  });

  it('offers every role but the one someone has', () => {
    expect(roleChanges('member').map((c) => c.role)).toEqual(['admin', 'poster']);
    expect(roleChanges('poster').map((c) => c.title)).toEqual(['Make admin', 'Stop them posting']);
    expect(roleChanges('admin').map((c) => c.title)).toEqual(['Let them post', 'Remove as admin']);
  });

  it('in a college, only lets members post or stop, and keeps its representatives as admins', () => {
    expect(roleChanges('member', 'college').map((c) => c.role)).toEqual(['poster']);
    expect(roleChanges('poster', 'college').map((c) => c.role)).toEqual(['member']);
    expect(roleChanges('admin', 'college')).toEqual([]);
    expect(canRemove('admin', 'college')).toBe(false);
    expect(canRemove('member', 'college')).toBe(true);
    expect(canRemove('admin', 'club')).toBe(true);
  });

  it('leaves a college’s name and about to its institution page', () => {
    expect(canEditHere({ myRole: 'admin', kind: 'general' })).toBe(true);
    expect(canEditHere({ myRole: 'admin', kind: 'college' })).toBe(false);
    expect(canEditHere({ myRole: 'poster', kind: 'club' })).toBe(false);
  });

  it('counts members in short form', () => {
    expect(membersLabel(1)).toBe('1 member');
    expect(membersLabel(12_400)).toBe('12K members');
  });

  it('says what kind of community it is', () => {
    expect(communityLine({ kind: 'college', memberCount: 1200, parent: null, college: college() })).toBe('College · Warangal · 1.2K members');
    expect(communityLine({ kind: 'club', memberCount: 40, parent: { id: 'c1', name: 'GDC Warangal', slug: 'gdc' }, college: null })).toBe(
      'Club · GDC Warangal · 40 members',
    );
    expect(communityLine({ kind: 'general', memberCount: 1, parent: null, college: null })).toBe('1 member');
  });

  it('warns the last member, an admin, that leaving closes the community', () => {
    expect(leaveCopy(general('admin', 1)).confirm).toBe('Leave and close');
    expect(leaveCopy(general('admin', 5)).confirm).toBe('Leave');
    expect(leaveCopy(general('member', 1)).title).toBe('Leave this community?');
  });
});

describe('where you stand', () => {
  it('joins a general community, asks a college, and needs to be a student for a club', () => {
    expect(placeIn(general(null))).toBe('join');
    expect(placeIn(general('member'))).toBe('in');
    expect(placeIn(ofCollege(null))).toBe('ask');
    expect(placeIn(ofCollege(null, { student: 'requested' }))).toBe('asked');
    expect(placeIn(ofCollege(null, {}, 'suspended'))).toBe('held');
    expect(placeIn({ myRole: null, kind: 'club', college: null })).toBe('club');
  });

  it('lets students leave a college and take back a request, but not its representatives', () => {
    expect(canLeave(ofCollege('member', { student: 'active' }))).toBe(true);
    expect(canLeave(ofCollege(null, { student: 'requested' }))).toBe(true);
    expect(canLeave(ofCollege('admin', { representative: 'verified' }))).toBe(false);
    expect(canLeave(ofCollege(null))).toBe(false);
    expect(canLeave(general('admin'))).toBe(true);
    expect(leaveCopy(ofCollege(null, { student: 'requested' })).confirm).toBe('Take it back');
    expect(leaveCopy(ofCollege('member', { student: 'active' })).message).toContain('leave its clubs too');
  });

  it('lets a verified college’s verified representatives start clubs', () => {
    expect(canStartClub(ofCollege('admin', { representative: 'verified' }))).toBe(true);
    expect(canStartClub(ofCollege('admin', { representative: 'verified' }, 'suspended'))).toBe(false);
    expect(canStartClub(ofCollege('member', { student: 'active' }))).toBe(false);
    expect(canStartClub(general('admin'))).toBe(false);
  });

  it('shows clubs on a college and Manage to its representatives only', () => {
    expect(tabsOf({ kind: 'general', college: null }).map((t) => t.key)).toEqual(['posts', 'announcements', 'events', 'about']);
    expect(tabsOf({ kind: 'college', college: college() }).map((t) => t.key)).toEqual(['posts', 'announcements', 'events', 'clubs', 'about']);
    expect(tabsOf({ kind: 'college', college: college({ representative: 'pending' }) }).map((t) => t.key)).toContain('manage');
    expect(tabsOf({ kind: 'club', college: null }).map((t) => t.key)).toEqual(['posts', 'announcements', 'events', 'about']);
  });
});

describe('club proposals and heads', () => {
  it('lets a verified college’s linked students propose clubs, but not its representatives', () => {
    expect(canProposeClub(ofCollege('member', { student: 'active' }))).toBe(true);
    expect(canProposeClub(ofCollege('member', { student: 'active' }, 'suspended'))).toBe(false);
    expect(canProposeClub(ofCollege(null, { student: 'requested' }))).toBe(false);
    expect(canProposeClub(ofCollege('admin', { student: 'active', representative: 'verified' }))).toBe(false);
    expect(canProposeClub(general('member'))).toBe(false);
  });

  it('shows proposals to its representatives and linked students', () => {
    expect(seesClubProposals(ofCollege('admin', { representative: 'verified' }))).toBe(true);
    expect(seesClubProposals(ofCollege('member', { student: 'active' }, 'suspended'))).toBe(true);
    expect(seesClubProposals(ofCollege(null, { representative: 'pending' }))).toBe(false);
    expect(seesClubProposals(general('admin'))).toBe(false);
  });

  it('adds and takes off heads, up to five', () => {
    const people = Array.from({ length: 6 }, (_, i) => ({ id: `u${i}` }));
    let heads: { id: string }[] = [];
    for (const p of people) heads = toggleHead(heads, p);
    expect(heads.map((h) => h.id)).toEqual(['u0', 'u1', 'u2', 'u3', 'u4']);
    expect(heads).toHaveLength(MAX_HEADS);
    expect(toggleHead(heads, { id: 'u2' }).map((h) => h.id)).toEqual(['u0', 'u1', 'u3', 'u4']);
  });
});