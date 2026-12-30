import { EMPTY_PROFILE } from '@/features/vendor/lib/business-form';
import { addressNote, draftSaver, draftStep, needLine, problemOnLeaving, resumeDraft, setupLine, setupPath, setupScore } from '@/features/vendor/lib/setup';
import type { BusinessCatalog } from '@/types/business';

const filled = { ...EMPTY_PROFILE, name: 'Print Hub', phone: '9876500011', state: 'Telangana', city: 'Hyderabad' };

describe('setup score', () => {
  const setup = [
    { item: 'phone' as const, done: true },
    { item: 'photo' as const, done: false },
    { item: 'pricing' as const, done: false },
  ];
  it('counts what is done and names what comes next', () => {
    expect(setupScore({ setup })).toEqual({ done: 1, total: 3, percent: 33, next: 'photo' });
    expect(setupLine({ setup })).toBe('1 of 3 done · Next: Cover photo');
    expect(setupPath('pricing')).toBe('/(vendor)/businesses/[id]/prices');
    expect(setupPath('gstin')).toBe('/(vendor)/businesses/[id]/details');
  });
  it('is ready when all is done, or nothing is needed', () => {
    expect(setupLine({ setup: setup.map((s) => ({ ...s, done: true })) })).toBe('Ready to publish');
    expect(setupScore({ setup: [] })).toBeNull();
    expect(setupLine({ setup: [] })).toBe('Ready to publish');
    expect([draftStep({ missing: ['photo'] }), draftStep({ missing: [] })]).toEqual([2, 3]);
  });
});

describe('basic details', () => {
  it('checks a phone number and PIN on leaving them, but not while they are empty', () => {
    expect(problemOnLeaving('phone', { ...EMPTY_PROFILE, phone: '123' })).toContain('10-digit Indian mobile number');
    expect(problemOnLeaving('pincode', { ...EMPTY_PROFILE, pincode: '12' })).toContain('6-digit PIN code');
    expect(problemOnLeaving('phone', EMPTY_PROFILE)).toBeUndefined();
    expect(problemOnLeaving('phone', filled)).toBeUndefined();
  });
  it('says what is still needed, and nothing once the required fields are in', () => {
    expect(needLine(EMPTY_PROFILE)).toBe('To continue, add the business name, add a 10-digit phone number, add the state and add the city.');
    expect(needLine(filled)).toBeNull();
    expect(needLine(filled, ['agree to the payment terms'])).toBe('To continue, agree to the payment terms.');
  });
  it('tells an event organiser the address is not the venue', () => {
    expect(addressNote('events')).toContain('not an event venue');
    expect(addressNote('pod')).not.toContain('venue');
  });
});

describe('finishing later', () => {
  const categories = [{ module: 'pod', signupsOpen: true, types: [{ id: 'print_shop' }] }] as unknown as BusinessCatalog['categories'];
  it('resumes at the last step that still exists, keeping what was typed', () => {
    expect(resumeDraft({ module: 'pod', type: 'print_shop', values: filled }, categories)).toEqual({ module: 'pod', type: 'print_shop', values: filled });
    expect(resumeDraft({ module: 'events', type: null, values: filled }, categories)).toEqual({ module: null, type: null, values: filled });
    expect(resumeDraft(null, categories)).toEqual({ module: null, type: null, values: EMPTY_PROFILE });
  });
  it('saves only the latest, reports a failed save, and saves nothing once stopped', async () => {
    const sent: string[] = [];
    const saver = draftSaver(async (body: string) => {
      if (body === 'bad') throw new Error('offline');
      sent.push(body);
    }, 5);
    saver.queue('a');
    saver.queue('b');
    await saver.flush();
    expect(sent).toEqual(['b']);
    saver.queue('bad');
    await expect(saver.flush()).rejects.toThrow('offline');
    saver.queue('c');
    await saver.stop();
    saver.queue('d');
    await saver.flush();
    expect(sent).toEqual(['b']);
    saver.resume();
    saver.queue('e');
    await saver.flush();
    expect(sent).toEqual(['b', 'e']);
  });
});
