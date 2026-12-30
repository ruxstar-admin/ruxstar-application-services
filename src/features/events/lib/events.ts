import type { Ionicons } from '@expo/vector-icons';
import { money } from '@/features/vendor/lib/pod';
import { cleanPhone, personErrors as fieldErrors, type PersonFields } from '@/lib/booking/people';
import { fromIst, istParts } from '@/lib/dates';
import type {
  EventBusiness,
  EventCard,
  EventDetail,
  EventHost,
  EventInput,
  EventKind,
  EventQuestion,
  EventRules,
  EventVenue,
  HolderInput,
  RefundPolicy,
  StaffPermission,
  TicketOrderStatus,
  TicketStatus,
  VendorEvent,
  VendorEventStatus,
} from '@/types/events';

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'error';
type Icon = keyof typeof Ionicons.glyphMap;

/** Who runs it, for “By …”: the community on a community's event, else the business. */
export const hostName = (e: { business: EventBusiness | null; host?: EventHost | null }) => e.host?.community?.name ?? e.business?.name ?? 'Ruxstar';

export const KIND_LABEL: Record<EventKind, string> = { show: 'Concerts & shows', sports: 'Sports', meetup: 'Workshops & meetups' };
export const KIND_ICON: Record<EventKind, Icon> = { show: 'musical-notes-outline', sports: 'football-outline', meetup: 'people-outline' };
export const KINDS = Object.keys(KIND_LABEL) as EventKind[];

export const ORDER_STATUS: Record<TicketOrderStatus, { label: string; tone: Tone }> = {
  awaiting_payment: { label: 'Not paid yet', tone: 'warning' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};
export const TICKET_STATUS: Record<TicketStatus, { label: string; tone: Tone }> = {
  awaiting_payment: { label: 'Not paid yet', tone: 'warning' },
  valid: { label: 'Valid', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};
export const EVENT_STATUS: Record<VendorEventStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'warning' },
  live: { label: 'On sale', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'error' },
  ended: { label: 'Ended', tone: 'neutral' },
};

/** What an organiser can let someone do at one event. */
export const STAFF_PERMISSIONS: { key: StaffPermission; label: string; detail: string }[] = [
  { key: 'scan.entry', label: 'Scan entry', detail: 'Let people in' },
  { key: 'scan.exit', label: 'Scan exit', detail: 'Record people leaving' },
  { key: 'counts', label: 'See live counts', detail: 'Entries, exits and how many are inside now' },
  { key: 'guests', label: 'See guest list', detail: 'Names, and help with ticket problems. They must be verified' },
  { key: 'sales', label: 'See sales', detail: 'Money collected, to look at only' },
  { key: 'refunds', label: 'Give refunds', detail: 'Refund a booking in full, with a reason. They must be verified' },
  { key: 'staff', label: 'Manage staff', detail: 'Add or remove staff, giving only what they have themselves' },
];
export const staffCan = (permissions: readonly StaffPermission[]) =>
  STAFF_PERMISSIONS.filter((p) => permissions.includes(p.key))
    .map((p) => p.label)
    .join(', ');

/** When someone's access starts and ends, or null when it isn't limited. */
export function accessLine(from: string | null, until: string | null): string | null {
  const at = (iso: string) => `${dayText(iso)}, ${timeText(iso)}`;
  if (from && until) return `${at(from)} to ${at(until)}`;
  return from ? `From ${at(from)}` : until ? `Until ${at(until)}` : null;
}

/** Fewer seats than this show as "Only N left". */
export const FEW_LEFT = 20;

/** The exact spot when the organiser pinned it, or else the address. */
export const mapsUrl = (venue: EventVenue) =>
  `https://www.google.com/maps/search/?api=1&query=${venue.point ? `${venue.point.lat},${venue.point.lng}` : encodeURIComponent(`${venue.name}, ${venue.address}, ${venue.city}`)}`;

export type When = 'any' | 'today' | 'weekend' | 'week' | 'month' | 'day';
export const WHEN_LABEL: Record<When, string> = { any: 'Any date', today: 'Today', weekend: 'This weekend', week: 'Next 7 days', month: 'Next 30 days', day: 'Pick a day' };

/** The first and last day of a choice in the date filter, in India. "Pick a day" needs one before it filters. */
export function whenRange(when: When, day: string, now = Date.now()): { from?: string; to?: string } {
  const plus = (n: number) => istParts(new Date(now + n * 24 * 60 * 60_000).toISOString()).day;
  if (when === 'today') return { from: plus(0), to: plus(0) };
  if (when === 'week') return { from: plus(0), to: plus(6) };
  if (when === 'month') return { from: plus(0), to: plus(29) };
  if (when === 'day') return day ? { from: day, to: day } : {};
  if (when === 'weekend') {
    const weekday = new Date(Date.parse(`${plus(0)}T12:00:00Z`)).getUTCDay();
    const sunday = (7 - weekday) % 7;
    return { from: plus(Math.max(0, sunday - 1)), to: plus(sunday) };
  }
  return {};
}

const IST_MS = 330 * 60_000;
const pad = (n: number) => String(n).padStart(2, '0');

export { fromIst, istParts };

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Sat, 16 Nov" in India. */
export function dayText(iso: string): string {
  const d = new Date(Date.parse(iso) + IST_MS);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "7:30 pm" in India. */
export function timeText(iso: string): string {
  const d = new Date(Date.parse(iso) + IST_MS);
  const h = d.getUTCHours();
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(d.getUTCMinutes())} ${h < 12 ? 'am' : 'pm'}`;
}

/** "Sat, 16 Nov · 7:00 pm – 11:00 pm", or both days when it runs past midnight. */
export function whenLine(startsAt: string, endsAt: string): string {
  const sameDay = istParts(startsAt).day === istParts(endsAt).day;
  return sameDay
    ? `${dayText(startsAt)} · ${timeText(startsAt)} – ${timeText(endsAt)}`
    : `${dayText(startsAt)}, ${timeText(startsAt)} – ${dayText(endsAt)}, ${timeText(endsAt)}`;
}

/** "Free", "₹500 per team", "From ₹500". */
export function priceLine(card: Pick<EventCard, 'free' | 'team' | 'priceFrom'>): string {
  if (card.free) return 'Free';
  return card.team ? `${money(card.priceFrom)} per team` : `From ${money(card.priceFrom)}`;
}

/** "Online", or the venue and city. */
export const placeLine = (card: Pick<EventCard, 'online' | 'venueName' | 'city'>) =>
  card.online ? 'Online' : [card.venueName, card.city ? card.city[0]!.toUpperCase() + card.city.slice(1) : null].filter(Boolean).join(', ');

/** The refund rule in a sentence the customer reads before paying. */
export function refundText(refunds: EventDetail['refunds'], free = false): string {
  if (refunds.policy === 'none') return free ? 'The organiser has turned off cancelling for this event.' : 'No refunds. The organiser doesn’t give refunds for this event.';
  if (!refunds.until) return 'Full refund if you cancel before the event starts.';
  const until = `${dayText(refunds.until)}, ${timeText(refunds.until)}`;
  return free ? `Cancel any time before ${until}.` : `Full refund, fee included, if you cancel before ${until}. If the organiser cancels, you always get it all back.`;
}

// Picking tickets and filling in one card per person.

/** Tickets wanted, by ticket type. */
export type Selection = Record<string, number>;

export const countOf = (selection: Selection) => Object.values(selection).reduce((sum, n) => sum + n, 0);

export function orderPrice(selection: Selection, tiers: { id: string; price: number }[], platformFee: number, team = false, discount = 0) {
  const items = tiers.reduce((sum, t) => sum + (team ? (selection[t.id] ? t.price : 0) : t.price * (selection[t.id] ?? 0)), 0);
  const fee = items > 0 ? platformFee : 0;
  const off = Math.min(Math.max(discount, 0), items);
  return { items, discount: off, fee, total: items - off + fee };
}

export interface PersonDraft extends PersonFields {
  tierId: string;
  /** Someone on Ruxstar to share this ticket with; optional. */
  username: string;
}

let keys = 0;
const blank = (tierId: string): PersonDraft => ({ key: `p${keys++}`, tierId, name: '', phone: '', username: '', answers: {} });

/**
 * One card per ticket in the order picked, keeping what was typed when the counts change. The first card starts
 * with the buyer's own name and number, since most people buy for themselves too.
 */
export function peopleFor(selection: Selection, tierOrder: string[], previous: PersonDraft[], me?: { name: string | null; mobile: string | null }): PersonDraft[] {
  const next: PersonDraft[] = [];
  for (const tierId of tierOrder) {
    const kept = previous.filter((p) => p.tierId === tierId);
    for (let i = 0; i < (selection[tierId] ?? 0); i++) next.push(kept[i] ?? blank(tierId));
  }
  if (next[0] && !previous.length && me) next[0] = { ...next[0], name: me.name ?? '', phone: me.mobile ?? '' };
  return next;
}

/** Players for a team entry, all on the team's ticket type. */
export function playersFor(count: number, tierId: string, previous: PersonDraft[], me?: { name: string | null; mobile: string | null }) {
  return peopleFor({ [tierId]: count }, [tierId], previous.map((p) => ({ ...p, tierId })), me);
}

export { cleanPhone } from '@/lib/booking/people';

const USERNAME = /^[a-z0-9_.]{3,20}$/;
export const cleanUsername = (text: string) => text.trim().replace(/^@/, '').toLowerCase();

/** What's wrong on one person's card, by field. */
export function personErrors(person: PersonFields & { username?: string }, questions: readonly EventQuestion[]): Record<string, string> {
  const errors = fieldErrors(person, questions);
  if (person.username?.trim() && !USERNAME.test(cleanUsername(person.username))) errors.username = 'Their Ruxstar username, like @ravi';
  return errors;
}

export const toHolders = (people: PersonDraft[], questions: EventQuestion[]): HolderInput[] =>
  people.map((p) => {
    const answers = questions.filter((q) => p.answers[q.id]?.trim()).map((q) => ({ id: q.id, answer: p.answers[q.id]!.trim() }));
    return { tierId: p.tierId, name: p.name.trim(), phone: cleanPhone(p.phone), ...(p.username?.trim() ? { username: cleanUsername(p.username) } : {}), ...(answers.length ? { answers } : {}) };
  });

/** "2 × General, 1 × VIP" */
export const linesText = (lines: { name: string; quantity: number }[]) => lines.map((l) => `${l.quantity} × ${l.name}`).join(', ');

// Making an event.

export interface TierDraft {
  id?: string;
  name: string;
  /** Rupees as typed. */
  price: string;
  capacity: string;
  /** Sold or held, when editing: the floor for capacity, and it can't be removed. */
  taken: number;
}

export interface QuestionDraft {
  id?: string;
  label: string;
  required: boolean;
}

export interface EventDraft {
  kind: EventKind;
  title: string;
  description: string;
  online: boolean;
  venueName: string;
  address: string;
  city: string;
  /** Pinned from where the organiser stood; optional. */
  point: { lat: number; lng: number } | null;
  link: string;
  startDay: string;
  startTime: string;
  endDay: string;
  endTime: string;
  team: boolean;
  teamMin: string;
  teamMax: string;
  tiers: TierDraft[];
  questions: QuestionDraft[];
  refunds: RefundPolicy;
}

export const emptyDraft = (kind: EventKind = 'show', city = ''): EventDraft => ({
  kind,
  title: '',
  description: '',
  online: false,
  venueName: '',
  address: '',
  city,
  point: null,
  link: 'https://',
  startDay: '',
  startTime: '19:00',
  endDay: '',
  endTime: '22:00',
  team: false,
  teamMin: '5',
  teamMax: '11',
  tiers: [{ name: 'General', price: '', capacity: '', taken: 0 }],
  questions: [],
  refunds: 'standard',
});

export function draftOf(event: VendorEvent): EventDraft {
  const start = istParts(event.startsAt);
  const end = istParts(event.endsAt);
  return {
    kind: event.kind,
    title: event.title,
    description: event.description ?? '',
    online: event.online,
    venueName: event.venue?.name ?? '',
    address: event.venue?.address ?? '',
    city: event.venue?.city ?? '',
    point: event.venue?.point ?? null,
    link: event.onlineLink ?? 'https://',
    startDay: start.day,
    startTime: start.time,
    endDay: end.day,
    endTime: end.time,
    team: !!event.teamSize,
    teamMin: String(event.teamSize?.min ?? 5),
    teamMax: String(event.teamSize?.max ?? 11),
    tiers: event.tiers.map((t) => ({ id: t.id, name: t.name, price: t.price ? String(t.price / 100) : '0', capacity: String(t.capacity), taken: t.sold + t.held })),
    questions: event.questions.map((q) => ({ id: q.id, label: q.label, required: q.required })),
    refunds: event.refunds,
  };
}

/** Rupees typed, as paise; null when it isn't a price. */
export function paiseOf(text: string): number | null {
  const clean = text.replace(/[,\s₹]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);

export type DraftStep = 'basics' | 'when' | 'tickets' | 'extras';
export const DRAFT_STEPS: { key: DraftStep; label: string }[] = [
  { key: 'basics', label: 'About' },
  { key: 'when', label: 'When & where' },
  { key: 'tickets', label: 'Tickets' },
  { key: 'extras', label: 'Questions' },
];

/** What's wrong on one step of the event form, by field. `savedStart` is the start already saved: keeping it is fine once it has passed. */
export function draftErrors(
  draft: EventDraft,
  step: DraftStep,
  rules: Pick<EventRules, 'maxTicketTypes' | 'maxQuestions' | 'maxDays'>,
  now = Date.now(),
  savedStart?: string,
) {
  const errors: Record<string, string> = {};
  if (step === 'basics') {
    if (draft.title.trim().length < 3) errors.title = 'At least 3 letters';
  }
  if (step === 'when') {
    if (!draft.startDay) errors.startDay = 'Pick the day it starts';
    if (!draft.endDay) errors.endDay = 'Pick the day it ends';
    if (draft.startDay && draft.endDay) {
      const start = Date.parse(fromIst(draft.startDay, draft.startTime));
      const end = Date.parse(fromIst(draft.endDay, draft.endTime));
      const kept = savedStart !== undefined && Date.parse(savedStart) === start;
      if (start <= now && !kept) errors.startDay = 'Pick a time that hasn’t passed';
      else if (end <= start) errors.endTime = 'It must end after it starts';
      else if (end - start > rules.maxDays * 24 * 60 * 60_000) errors.endDay = `Events run for up to ${rules.maxDays} days`;
    }
    if (draft.online) {
      if (!/^https:\/\/\S+\.\S+/.test(draft.link.trim())) errors.link = 'The meeting link, starting https://';
    } else {
      if (draft.venueName.trim().length < 2) errors.venueName = 'The venue’s name';
      if (draft.address.trim().length < 5) errors.address = 'Street and area, so people can find it';
      if (draft.city.trim().length < 2) errors.city = 'The city';
    }
  }
  if (step === 'tickets') {
    if (draft.team) {
      const min = whole(draft.teamMin);
      const max = whole(draft.teamMax);
      if (!min || min < 1 || min > 50) errors.teamMin = '1 to 50';
      if (!max || max < 1 || max > 50) errors.teamMax = '1 to 50';
      else if (min && max < min) errors.teamMax = 'At least the smallest team';
    }
    if (draft.tiers.length > rules.maxTicketTypes) errors.tiers = `Up to ${rules.maxTicketTypes} ticket types`;
    const names = new Set<string>();
    draft.tiers.forEach((t, i) => {
      const name = t.name.trim().toLowerCase();
      if (!name) errors[`tier${i}.name`] = 'Name it, like General or VIP';
      else if (names.has(name)) errors[`tier${i}.name`] = 'Each ticket type needs its own name';
      names.add(name);
      if (paiseOf(t.price) === null) errors[`tier${i}.price`] = 'Rupees, or 0 for free';
      const capacity = whole(t.capacity);
      if (!capacity || capacity < 1) errors[`tier${i}.capacity`] = draft.team ? 'How many teams' : 'How many people';
      else if (capacity < t.taken) errors[`tier${i}.capacity`] = `${t.taken} already booked`;
    });
  }
  if (step === 'extras') {
    if (draft.questions.length > rules.maxQuestions) errors.questions = `Up to ${rules.maxQuestions} questions`;
    draft.questions.forEach((q, i) => {
      if (q.label.trim().length < 3) errors[`question${i}`] = 'Write the question, like T-shirt size';
    });
  }
  return errors;
}

export function toEventInput(draft: EventDraft): EventInput {
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    kind: draft.kind,
    venue: draft.online ? null : { name: draft.venueName.trim(), address: draft.address.trim(), city: draft.city.trim(), point: draft.point },
    online: draft.online ? { link: draft.link.trim() } : null,
    startsAt: fromIst(draft.startDay, draft.startTime),
    endsAt: fromIst(draft.endDay, draft.endTime),
    team: draft.team ? { min: Number(draft.teamMin), max: Number(draft.teamMax) } : null,
    tiers: draft.tiers.map((t) => ({ ...(t.id ? { id: t.id } : {}), name: t.name.trim(), price: paiseOf(t.price) ?? 0, capacity: Number(t.capacity) })),
    questions: draft.questions.map((q) => ({ ...(q.id ? { id: q.id } : {}), label: q.label.trim(), required: q.required })),
    refunds: draft.refunds,
  };
}

/** Times offered when picking when an event starts or ends: every half hour. */
export const HALF_HOURS = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 ? 30 : 0;
  return { key: `${pad(h)}:${pad(m)}`, label: `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}` };
});

/** "Mon 16 Nov" for India's `YYYY-MM-DD`. */
export function dayLabel(day: string): string {
  const d = new Date(Date.parse(`${day}T12:00:00Z`));
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** The next `count` days in India, for picking a date. */
export function istDays(count: number, from = Date.now()): { key: string; label: string }[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(from + IST_MS + i * 24 * 60 * 60_000);
    const key = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    return { key, label: i === 0 ? 'Today' : `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` };
  });
}

/** Seats sold out of all seats, across ticket types. */
export function soldLine(event: Pick<VendorEvent, 'tiers' | 'teamSize'>): string {
  const sold = event.tiers.reduce((sum, t) => sum + t.sold, 0);
  const capacity = event.tiers.reduce((sum, t) => sum + t.capacity, 0);
  return `${sold} of ${capacity} ${event.teamSize ? 'teams' : 'tickets'} booked`;
}
