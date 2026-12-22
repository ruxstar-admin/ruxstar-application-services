import { paiseOf } from '@/features/events/lib/events';
import { hoursProblem, toHours, weekHoursOf, type DayHours } from '@/features/turf/lib/forms';
import type { GymFacility, GymRuleSettings, GymSetupInput, PlanInput, PlanKind, PlanView, TrainerInput, TrainerView, VendorGym } from '@/types/gym';
import type { Point } from '@/types/turf';
import { PLAN_KINDS, isMonthly } from './gym';

/** ₹2,00,000, in paise: the most a plan can cost. */
const MAX_PRICE = 2_00_000_00;
const PINCODE = /^[1-9][0-9]{5}$/;
const DEFAULT_HOURS = { from: '05:00', to: '22:00' };

const rupees = (paise: number) => String(paise / 100);

// The gym.

export interface GymDraft {
  name: string;
  description: string;
  address: string;
  city: string;
  pincode: string;
  /** Kept on every save: the API clears it when a venue comes without one. */
  point: Point | null;
  facilities: GymFacility[];
  hours: DayHours[];
  womenOnly: boolean;
}

export const emptyGym = (city = ''): GymDraft => ({
  name: '',
  description: '',
  address: '',
  city,
  pincode: '',
  point: null,
  facilities: [],
  hours: weekHoursOf([1, 2, 3, 4, 5, 6].map((day) => ({ day, open: DEFAULT_HOURS.from, close: DEFAULT_HOURS.to })), DEFAULT_HOURS),
  womenOnly: false,
});

export const gymDraftOf = (g: VendorGym): GymDraft => ({
  name: g.name,
  description: g.description ?? '',
  address: g.venue.address,
  city: g.venue.city,
  pincode: g.venue.pincode ?? '',
  point: g.venue.point,
  facilities: g.facilities.map((f) => f.key),
  hours: weekHoursOf(g.hours, DEFAULT_HOURS),
  womenOnly: g.womenOnly,
});

export type GymErrors = Partial<Record<'name' | 'description' | 'address' | 'city' | 'pincode' | 'hours', string>>;

export function gymErrors(d: GymDraft): GymErrors {
  const e: GymErrors = {};
  const name = d.name.trim();
  if (name.length < 2 || name.length > 80) e.name = 'Give the gym a name of 2 to 80 letters.';
  if (d.description.trim().length > 2000) e.description = 'Keep it under 2,000 letters.';
  if (d.address.trim().length < 5) e.address = 'Add the address members should come to.';
  if (d.city.trim().length < 2) e.city = 'Add the city.';
  if (d.pincode.trim() && !PINCODE.test(d.pincode.trim())) e.pincode = 'A pincode is 6 digits.';
  const hours = hoursProblem(d.hours);
  if (hours) e.hours = hours;
  return e;
}

export const toGymInput = (d: GymDraft): GymSetupInput => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  venue: { address: d.address.trim(), city: d.city.trim(), pincode: d.pincode.trim() || null, point: d.point },
  facilities: d.facilities,
  hours: toHours(d.hours),
  womenOnly: d.womenOnly,
});

// Plans.

/** One row per kind. `saved`: the gym has it already, so turning it off keeps it listed but off sale. */
export interface PlanDraft {
  kind: PlanKind;
  on: boolean;
  saved: boolean;
  price: string;
  freezeDays: number;
  days: number;
}

export const planDraftsOf = (plans: readonly PlanView[]): PlanDraft[] =>
  PLAN_KINDS.map((kind) => {
    const p = plans.find((x) => x.kind === kind);
    return p
      ? { kind, on: p.enabled, saved: true, price: rupees(p.price), freezeDays: p.freezeDays, days: kind === 'trial' ? p.days : 1 }
      : { kind, on: false, saved: false, price: '', freezeDays: 0, days: 1 };
  });

/** Sent to the API: plans turned on, and saved ones turned off. */
const listed = (d: PlanDraft) => d.on || d.saved;

export type PlanErrors = Partial<Record<PlanKind, string>>;

export function planErrors(drafts: readonly PlanDraft[], rules: Pick<GymRuleSettings, 'maxFreezeDays' | 'maxTrialDays'>): PlanErrors {
  const e: PlanErrors = {};
  for (const d of drafts.filter(listed)) {
    const paise = paiseOf(d.price);
    const free = d.kind === 'trial' && paise === 0;
    if (paise === null || (!free && (paise < 100 || paise > MAX_PRICE))) {
      e[d.kind] = d.kind === 'trial' ? 'Enter 0 for a free trial, or up to ₹2,00,000.' : 'Enter a price from ₹1 to ₹2,00,000.';
    } else if (isMonthly(d.kind) && d.freezeDays > rules.maxFreezeDays) {
      e[d.kind] = `Members can freeze for up to ${rules.maxFreezeDays} days.`;
    } else if (d.kind === 'trial' && (d.days < 1 || d.days > rules.maxTrialDays)) {
      e[d.kind] = `A trial lasts 1 to ${rules.maxTrialDays} days.`;
    }
  }
  return e;
}

export function toPlanInputs(drafts: readonly PlanDraft[]): PlanInput[] {
  return drafts.filter(listed).map((d) => ({
    kind: d.kind,
    price: paiseOf(d.price) ?? 0,
    enabled: d.on,
    ...(isMonthly(d.kind) ? { freezeDays: d.freezeDays } : {}),
    ...(d.kind === 'trial' ? { days: d.days } : {}),
  }));
}

// Trainers.

export interface TrainerDraft {
  name: string;
  speciality: string;
  about: string;
}

export const emptyTrainer = (): TrainerDraft => ({ name: '', speciality: '', about: '' });
export const trainerDraftOf = (t: TrainerView): TrainerDraft => ({ name: t.name, speciality: t.speciality ?? '', about: t.about ?? '' });

export type TrainerErrors = Partial<Record<'name' | 'speciality' | 'about', string>>;

export function trainerErrors(d: TrainerDraft): TrainerErrors {
  const e: TrainerErrors = {};
  const name = d.name.trim();
  if (name.length < 2 || name.length > 60) e.name = 'A name of 2 to 60 letters.';
  if (d.speciality.trim().length > 80) e.speciality = 'Keep it under 80 letters.';
  if (d.about.trim().length > 500) e.about = 'Keep it under 500 letters.';
  return e;
}

export const toTrainerInputs = (drafts: readonly TrainerDraft[]): TrainerInput[] =>
  drafts.map((d) => ({ name: d.name.trim(), speciality: d.speciality.trim() || null, about: d.about.trim() || null }));
