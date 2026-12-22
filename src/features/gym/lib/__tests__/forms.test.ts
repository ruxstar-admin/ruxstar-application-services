import { weekHoursOf } from '@/features/turf/lib/forms';
import type { PlanView, VendorGym } from '@/types/gym';
import { emptyGym, emptyTrainer, gymDraftOf, gymErrors, planDraftsOf, planErrors, toGymInput, toPlanInputs, toTrainerInputs, trainerErrors, type GymDraft } from '../forms';

const rules = { maxFreezeDays: 30, maxTrialDays: 7 };
const plan = (p: Partial<PlanView> & Pick<PlanView, 'kind'>): PlanView => ({ label: '', price: 150_000, enabled: true, freezeDays: 0, days: 0, perMonth: null, ...p });
const ready: GymDraft = { ...emptyGym('Hyderabad'), name: 'Iron House', address: '12 Road No. 36, Jubilee Hills' };

describe('the gym form', () => {
  it('starts open Monday to Saturday, closed Sunday', () => {
    const d = emptyGym();
    expect(d.hours[0]!.open).toBe(false);
    expect(d.hours.slice(1).every((h) => h.open && h.from === '05:00' && h.to === '22:00')).toBe(true);
  });

  it('asks for a name, an address, a city and sensible hours', () => {
    expect(gymErrors(ready)).toEqual({});
    const e = gymErrors({ ...emptyGym(), pincode: '012345', hours: weekHoursOf([]) });
    expect(Object.keys(e).sort()).toEqual(['address', 'city', 'hours', 'name', 'pincode']);
    const late = ready.hours.map((h, i) => (i === 2 ? { ...h, from: '22:00', to: '06:00' } : h));
    expect(gymErrors({ ...ready, hours: late }).hours).toBe('Each day has to close after it opens.');
  });

  it('always sends the map pin, so saving never clears it', () => {
    const point = { lat: 17.43, lng: 78.41 };
    expect(toGymInput({ ...ready, point }).venue).toEqual({ address: ready.address, city: 'Hyderabad', pincode: null, point });
    expect(toGymInput(ready).venue.point).toBeNull();
    expect(toGymInput(ready).hours).toHaveLength(6);
    expect(toGymInput({ ...ready, description: '  ' }).description).toBeNull();
  });

  it('reads a saved gym back', () => {
    const gym = {
      name: 'Iron House',
      description: null,
      venue: { address: 'A road', city: 'Pune', pincode: '411001', point: { lat: 1, lng: 2 } },
      facilities: [{ key: 'cardio', name: 'Cardio' }],
      hours: [{ day: 1, open: '06:00', close: '21:00' }],
      womenOnly: true,
    } as unknown as VendorGym;
    const d = gymDraftOf(gym);
    expect(d).toMatchObject({ description: '', pincode: '411001', point: { lat: 1, lng: 2 }, facilities: ['cardio'], womenOnly: true });
    expect(d.hours[1]).toEqual({ open: true, from: '06:00', to: '21:00' });
    expect(d.hours[0]!.open).toBe(false);
  });
});

describe('plans', () => {
  it('lists every kind, with saved ones filled in', () => {
    const drafts = planDraftsOf([plan({ kind: 'month_3', price: 450_000, freezeDays: 10 }), plan({ kind: 'trial', price: 0, days: 3, enabled: false })]);
    expect(drafts.map((d) => d.kind)).toEqual(['month_1', 'month_3', 'month_6', 'month_12', 'day_pass', 'trial']);
    expect(drafts[1]).toEqual({ kind: 'month_3', on: true, saved: true, price: '4500', freezeDays: 10, days: 1 });
    expect(drafts[5]).toEqual({ kind: 'trial', on: false, saved: true, price: '0', freezeDays: 0, days: 3 });
    expect(drafts[0]).toMatchObject({ on: false, saved: false, price: '' });
  });

  it('sends plans turned on and saved ones turned off, leaving out the rest', () => {
    const drafts = planDraftsOf([plan({ kind: 'month_1', price: 180_000 }), plan({ kind: 'day_pass', price: 20_000 })]).map((d) =>
      d.kind === 'day_pass' ? { ...d, on: false } : d.kind === 'trial' ? { ...d, on: true, price: '0', days: 5 } : d,
    );
    expect(toPlanInputs(drafts)).toEqual([
      { kind: 'month_1', price: 180_000, enabled: true, freezeDays: 0 },
      { kind: 'day_pass', price: 20_000, enabled: false },
      { kind: 'trial', price: 0, enabled: true, days: 5 },
    ]);
  });

  it('checks prices, freeze days and the trial length against the rules', () => {
    const base = planDraftsOf([]);
    const set = (kind: string, patch: object) => base.map((d) => (d.kind === kind ? { ...d, on: true, ...patch } : d));
    expect(planErrors(set('month_1', { price: '1500' }), rules)).toEqual({});
    expect(planErrors(set('month_1', { price: '0' }), rules).month_1).toBe('Enter a price from ₹1 to ₹2,00,000.');
    expect(planErrors(set('month_1', { price: 'abc' }), rules).month_1).toBeDefined();
    expect(planErrors(set('month_1', { price: '200001' }), rules).month_1).toBeDefined();
    expect(planErrors(set('month_1', { price: '1500', freezeDays: 31 }), rules).month_1).toBe('Members can freeze for up to 30 days.');
    expect(planErrors(set('trial', { price: '0', days: 7 }), rules)).toEqual({});
    expect(planErrors(set('trial', { price: '0', days: 8 }), rules).trial).toBe('A trial lasts 1 to 7 days.');
    expect(planErrors(set('trial', { price: '0.5' }), rules).trial).toBe('Enter 0 for a free trial, or up to ₹2,00,000.');
  });

  it('ignores plans that are off and were never saved', () => {
    expect(planErrors(planDraftsOf([]), rules)).toEqual({});
    expect(toPlanInputs(planDraftsOf([]))).toEqual([]);
  });
});

describe('trainers', () => {
  it('needs a name and keeps the rest short', () => {
    expect(trainerErrors({ ...emptyTrainer(), name: 'Ravi' })).toEqual({});
    expect(trainerErrors(emptyTrainer()).name).toBeDefined();
    expect(trainerErrors({ name: 'Ravi', speciality: 'x'.repeat(81), about: 'y'.repeat(501) })).toEqual({
      speciality: 'Keep it under 80 letters.',
      about: 'Keep it under 500 letters.',
    });
  });

  it('sends blank details as null', () => {
    expect(toTrainerInputs([{ name: ' Ravi ', speciality: '', about: ' Ten years ' }])).toEqual([{ name: 'Ravi', speciality: null, about: 'Ten years' }]);
  });
});
