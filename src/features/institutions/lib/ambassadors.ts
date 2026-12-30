import { realDay, todayInIndia } from '@/features/certificates/lib/certificates';
import type { Ambassador, AmbassadorApplication, AmbassadorPosition, AmbassadorStatus } from '@/types/institution';

export const POSITIONS: readonly AmbassadorPosition[] = ['campus_lead', 'community_lead', 'content_creator', 'business_lead', 'event_lead'];

export const POSITION_LABEL: Record<AmbassadorPosition, string> = {
  campus_lead: 'Campus lead',
  community_lead: 'Community lead',
  content_creator: 'Content creator',
  business_lead: 'Business lead',
  event_lead: 'Event lead',
};

/** Content creators and event leads post in the college community and run its events while they hold the position. */
export const POSTS_AND_RUNS_EVENTS: readonly AmbassadorPosition[] = ['content_creator', 'event_lead'];

export const AMBASSADOR_STATUS: Record<AmbassadorStatus, { label: string; tone: 'neutral' | 'warning' | 'success' | 'error' }> = {
  applied: { label: 'Waiting for the college', tone: 'warning' },
  approved: { label: 'Ambassador', tone: 'success' },
  rejected: { label: 'Turned down', tone: 'error' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
  removed: { label: 'Removed', tone: 'error' },
  ended: { label: 'Ended', tone: 'neutral' },
};

/** Why a term's last day can't be saved, or null: from tomorrow, at most three years ahead. */
export function termProblem(day: string, now = Date.now()): string | null {
  if (!realDay(day) || day <= todayInIndia(now)) return 'Use a date from tomorrow.';
  return day > addDays(todayInIndia(now), 3 * 365) ? 'Use a date within three years.' : null;
}

/** A year from today, what a term starts out as. */
export const yearFromNow = (now = Date.now()) => addDays(todayInIndia(now), 365);

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export const PITCH_MIN = 20;
export const PITCH_MAX = 600;

/** "Event lead at GDC Warangal" */
export const ambassadorTitle = (position: AmbassadorPosition, college: string) => `${POSITION_LABEL[position]} at ${college}`;

/** Positions no one holds, in order: the ones a student can apply for. */
export const openPositions = (held: Pick<Ambassador, 'position'>[]) => POSITIONS.filter((p) => !held.some((a) => a.position === p));

/** Where a student stands, from their applications: one waiting for the college, the position they hold, and whether they can apply. */
export function ambassadorPlace<T extends Pick<AmbassadorApplication, 'status'>>(mine: T[]) {
  const open = mine.find((a) => a.status === 'applied') ?? null;
  const holding = mine.find((a) => a.status === 'approved') ?? null;
  return { open, holding, canApply: !open && !holding };
}

/** "Backed by Principal Rao and 2 more", or null with no one. `me` reads as "you". */
export function backedLine(endorsements: AmbassadorApplication['endorsements'], me?: string | null): string | null {
  if (!endorsements.length) return null;
  const names = endorsements.map((e) => (e.user.id === me ? 'you' : e.user.name));
  const [first, ...rest] = names;
  return rest.length ? `Backed by ${first} and ${rest.length} more` : `Backed by ${first}`;
}

export const backedByMe = (a: Pick<AmbassadorApplication, 'endorsements'>, me?: string | null) => !!me && a.endorsements.some((e) => e.user.id === me);
