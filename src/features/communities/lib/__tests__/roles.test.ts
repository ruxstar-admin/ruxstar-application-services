import { canPost, leaveCopy, membersLabel, roleChanges } from '../roles';

describe('community roles', () => {
  it('lets admins and posters post, and no one else', () => {
    expect(canPost('admin')).toBe(true);
    expect(canPost('poster')).toBe(true);
    expect(canPost('member')).toBe(false);
    expect(canPost(null)).toBe(false);
  });

  it('offers every role but the one someone has', () => {
    expect(roleChanges('member').map((c) => c.role)).toEqual(['admin', 'poster']);
    expect(roleChanges('poster').map((c) => c.title)).toEqual(['Make admin', 'Stop them posting']);
    expect(roleChanges('admin').map((c) => c.title)).toEqual(['Let them post', 'Remove as admin']);
  });

  it('counts members in short form', () => {
    expect(membersLabel(1)).toBe('1 member');
    expect(membersLabel(12_400)).toBe('12K members');
  });

  it('warns the last member, an admin, that leaving closes the community', () => {
    expect(leaveCopy({ myRole: 'admin', memberCount: 1 }).confirm).toBe('Leave and close');
    expect(leaveCopy({ myRole: 'admin', memberCount: 5 }).confirm).toBe('Leave');
    expect(leaveCopy({ myRole: 'member', memberCount: 1 }).title).toBe('Leave this community?');
  });
});
