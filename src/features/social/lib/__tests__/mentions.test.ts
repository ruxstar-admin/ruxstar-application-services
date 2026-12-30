import { listingOf, openEvents } from '../listing';
import { typedMention, withMention } from '../mentions';

describe('mentions while typing', () => {
  it('finds the @name before the caret from its second letter', () => {
    expect(typedMention('hi @ra', 6)).toEqual({ q: 'ra', start: 4 });
    expect(typedMention('hi @r', 5)).toBeNull();
    expect(typedMention('mail me@ruxstar', 15)).toBeNull();
    expect(typedMention('@ravi done', 10)).toBeNull();
    expect(typedMention('@ravi done', 5)).toEqual({ q: 'ravi', start: 1 });
  });

  it('completes it in place, and never past the limit', () => {
    expect(withMention('hi @ra', 6, 'ravi.k', 500)).toBe('hi @ravi.k ');
    expect(withMention('hi @ra how are you', 6, 'ravi.k', 500)).toBe('hi @ravi.k how are you');
    expect(withMention('hi @ra', 6, 'ravi.k', 8)).toBeNull();
    expect(withMention('hello', 5, 'ravi.k', 500)).toBeNull();
  });
});

describe('where a business post opens', () => {
  it("opens the business's own page, or nothing while it is closed", () => {
    expect(listingOf({ module: 'turf', listing: 'g1' })).toEqual({ href: { pathname: '/(customer)/turf/[id]', params: { id: 'g1' } }, action: 'Book a slot' });
    expect(listingOf({ module: 'clinic', listing: 'c1' })?.href).toEqual({ pathname: '/(customer)/appointments/[module]/[id]', params: { module: 'clinic', id: 'c1' } });
    expect(listingOf({ module: 'gym', listing: null })).toBeNull();
    // Posts from an API without the field.
    expect(listingOf({ module: 'pod' })).toBeNull();
    expect(listingOf({ module: 'events', listing: 'e1' })).toBeNull();
  });

  it('links only published events that are not over', () => {
    const at = (h: number) => new Date(Date.UTC(2026, 11, 30, h)).toISOString();
    const events = [
      { id: 'a', status: 'live', endsAt: at(12) },
      { id: 'b', status: 'live', endsAt: at(8) },
      { id: 'c', status: 'draft', endsAt: at(12) },
    ];
    expect(openEvents(events, Date.UTC(2026, 11, 30, 10)).map((e) => e.id)).toEqual(['a']);
  });
});
