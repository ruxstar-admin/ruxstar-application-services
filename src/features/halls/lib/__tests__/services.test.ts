import type { ServiceView } from '@/types/halls';
import { hallQuote } from '../halls';
import { addService, bookedServiceText, offersBareHall, outsideText, pickedServices, serviceDrafts, serviceErrors, serviceInputs } from '../services';

const service = (extra: Partial<ServiceView>): ServiceView => ({ id: 's', name: 'Sound', description: null, price: null, outside: 'free', royalty: null, basis: null, status: 'live', ...extra });
const dj = service({ id: 'dj', name: 'DJ', price: 500_000, outside: 'royalty', royalty: 100_000, basis: 'event' });
const sound = service({ id: 'sound' });
const decor = service({ id: 'decor', name: 'Stage Decoration', price: 800_000, outside: 'not_allowed' });
const pkg = { services: [sound, dj, decor] };

describe('outside services', () => {
  it('adds a royalty once, nothing for a free one, and never both providers', () => {
    const lines = pickedServices(pkg, [
      { id: 'dj', by: 'outside' },
      { id: 'sound', by: 'outside' },
    ]);
    expect(lines.map((l) => l.price)).toEqual([0, 100_000]);
    expect(hallQuote({ hallPrice: 3_000_000, services: lines, platformFee: 2_000 }).total).toBe(3_102_000);
    expect(pickedServices(pkg, [{ id: 'dj', by: 'venue' }])).toEqual([{ id: 'dj', name: 'DJ', by: 'venue', price: 500_000, basis: null }]);
    expect(lines.map(bookedServiceText)).toEqual(['Sound, your own: free', 'DJ, your own: royalty per event']);
  });

  it('says what each rule means', () => {
    expect(outsideText(dj)).toBe('Bring your own: ₹1,000 royalty per event');
    expect(outsideText(decor)).toBe('Bringing your own isn’t allowed');
  });

  it('offers the hall alone once', () => {
    expect(offersBareHall([{ kind: 'catering', status: 'live' }])).toBe(true);
    expect(offersBareHall([{ kind: 'hall_only', status: 'live' }])).toBe(false);
    expect(offersBareHall([{ kind: 'hall_only', status: 'paused' }])).toBe(true);
  });
});

describe('the package form', () => {
  it('always asks about sound, DJ and decoration, and saves only what was answered', () => {
    const list = serviceDrafts();
    expect(list.map((d) => d.name)).toEqual(['Sound', 'DJ', 'Stage Decoration']);
    expect(serviceErrors(list)).toEqual({});
    expect(serviceInputs(list)).toEqual([]);
    expect(serviceInputs(serviceDrafts([dj]))).toEqual([{ id: 'dj', name: 'DJ', description: null, price: 500_000, outside: 'royalty', royalty: 100_000, basis: 'event', status: 'live' }]);
  });

  it('needs a royalty, a choice and a name of its own', () => {
    const list = addService(addService(serviceDrafts([dj]), 'Lighting'), ' dj ').map((d) => (d.key === 'dj' ? { ...d, royalty: '0' } : d));
    expect(serviceErrors(list)).toEqual({
      'dj.royalty': 'Enter the royalty, from ₹1 to ₹2,00,000',
      'new-1.outside': 'Pick one',
      'new-2.name': 'This service is in the package already',
      'new-2.outside': 'Pick one',
    });
  });
});
