import { hostName } from '../events';
import { BUSINESS, organiserCopy, organiserPaths } from '../organiser';

describe('who runs an event', () => {
  const business = { id: 'b1', name: 'Sunburn Live' };
  const community = { id: 'c1', name: 'GDC Drama Club', slug: 'gdc-drama-club', kind: 'club' as const, institutionId: 'i1' };

  it('names the community on its events, else the business', () => {
    expect(hostName({ business: null, host: { kind: 'community', business: null, community } })).toBe('GDC Drama Club');
    expect(hostName({ business, host: { kind: 'business', business, community: null } })).toBe('Sunburn Live');
    expect(hostName({ business: null, host: null })).toBe('Ruxstar');
  });

  it('opens a business’s events in the vendor app and a community’s under the community', () => {
    expect(organiserPaths(BUSINESS, 'e1').edit).toEqual({ pathname: '/(vendor)/events/[id]/edit', params: { id: 'e1' } });
    const paths = organiserPaths({ kind: 'community', communityId: 'c1' }, 'e1');
    expect(paths.manage).toEqual({ pathname: '/(customer)/community/[id]/events/[eventId]', params: { id: 'c1', eventId: 'e1' } });
    expect(paths.bookings.pathname).toBe('/(customer)/community/[id]/events/[eventId]/attendees');
  });

  it('says whose share it is', () => {
    expect(organiserCopy(BUSINESS).share).toBe('Your share');
    expect(organiserCopy({ kind: 'community', communityId: 'c1' }).share).toBe('The college’s share');
  });
});
