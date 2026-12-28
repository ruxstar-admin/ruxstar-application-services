import { KINDS } from '@/features/certificates/lib/records';
import { combineDateTime } from '@/lib/dates';
import type { PassportOverview, PassportShare, PassportShareCreate, ShareAccess, ShareStatus } from '@/types/passport';
import { SECTION_KEYS, SECTIONS } from './passport';

export const LABEL_MAX = 100;
export const ITEMS_MAX = 50;
export const DAYS_MAX = 90;
const HOUR = 3_600_000;
const TOKEN = /^[A-Za-z0-9_-]{16,128}$/;

/** The token in a share link, or typed on its own; null when it is neither. */
export function shareTokenOf(text: string): string | null {
  const found = /\/passport\/share\/([^/?#\s]+)/.exec(text.trim())?.[1] ?? text.trim();
  return TOKEN.test(found) ? found : null;
}

export const LENGTHS = [
  { key: '1', label: '1 hour' },
  { key: '24', label: '1 day' },
  { key: '168', label: '7 days' },
  { key: '720', label: '30 days' },
  { key: 'custom', label: 'Pick an end' },
] as const;
export type ShareLength = (typeof LENGTHS)[number]['key'];

/** A day (`YYYY-MM-DD`) and time (`HH:MM`) on this phone's clock; undefined until chosen. */
export interface Moment {
  day?: string;
  time?: string;
}

export interface ShareDraft {
  label: string;
  entryIds: string[];
  recordIds: string[];
  /** False starts it now. */
  later: boolean;
  start: Moment;
  length: ShareLength;
  end: Moment;
  allowDownload: boolean;
}

export const emptyShare: ShareDraft = { label: '', entryIds: [], recordIds: [], later: false, start: {}, length: '24', end: {}, allowDownload: false };

const isoOf = ({ day, time }: Moment) => (day && time ? combineDateTime(day, time) : null);

/** The share to make, or what is missing. */
export function shareBody(d: ShareDraft, now = Date.now()): { body: PassportShareCreate; problem: null } | { body: null; problem: string } {
  const no = (problem: string) => ({ body: null, problem });
  const count = d.entryIds.length + d.recordIds.length;
  if (!count) return no('Choose at least one thing to share.');
  if (count > ITEMS_MAX) return no(`Share up to ${ITEMS_MAX} things at once.`);
  const startsAt = d.later ? isoOf(d.start) : null;
  if (d.later && !startsAt) return no('Choose when it starts.');
  const from = startsAt ? Date.parse(startsAt) : now;
  if (from < now) return no('The start has to be later than now.');
  const endsAt = d.length === 'custom' ? isoOf(d.end) : new Date(from + Number(d.length) * HOUR).toISOString();
  if (!endsAt) return no('Choose when it ends.');
  if (Date.parse(endsAt) <= from) return no('The end has to be after the start.');
  if (Date.parse(endsAt) - from > DAYS_MAX * 24 * HOUR) return no(`A share can last up to ${DAYS_MAX} days.`);
  return {
    body: {
      ...(d.label.trim() ? { label: d.label.trim() } : {}),
      entryIds: d.entryIds,
      recordIds: d.recordIds,
      ...(startsAt ? { startsAt } : {}),
      endsAt,
      allowDownload: d.allowDownload,
    },
    problem: null,
  };
}

export interface Shareable {
  id: string;
  type: 'entry' | 'record';
  title: string;
  line: string;
  /** Its private file goes with it. */
  hasFile: boolean;
}

/** Everything that can be shared: college records first, without revoked ones, then your entries by section. */
export const shareables = (p: PassportOverview): Shareable[] => [
  ...p.verifiedRecords
    .filter((r) => r.status === 'valid')
    .map((r) => ({ id: r.id, type: 'record' as const, title: r.title, line: `${KINDS[r.kind].label} · ${r.college.name}`, hasFile: !!r.pdf })),
  ...SECTION_KEYS.flatMap((s) => p.sections[s]).map((e) => ({
    id: e.id,
    type: 'entry' as const,
    title: e.title,
    line: [SECTIONS[e.section].label, e.organization].filter(Boolean).join(' · '),
    hasFile: !!e.attachment,
  })),
];

export const SHARE_STATUS: Record<ShareStatus, { label: string; tone: 'success' | 'warning' | 'neutral' | 'error' }> = {
  scheduled: { label: 'Not started', tone: 'warning' },
  active: { label: 'Active', tone: 'success' },
  expired: { label: 'Expired', tone: 'neutral' },
  revoked: { label: 'Revoked', tone: 'error' },
};

/** It still opens, or will: worth revoking. */
export const isLive = (s: Pick<PassportShare, 'status'>) => s.status === 'active' || s.status === 'scheduled';

const things = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

/** Its name, or how much it shares. */
export const shareTitle = (s: Pick<PassportShare, 'label' | 'entryIds' | 'recordIds'>) => s.label ?? `Passport share, ${things(s.entryIds.length + s.recordIds.length)}`;

/** "3 items · View only · 2 views" */
export const shareLine = (s: Pick<PassportShare, 'entryIds' | 'recordIds' | 'allowDownload' | 'viewCount'>) =>
  [things(s.entryIds.length + s.recordIds.length), s.allowDownload ? 'Downloads allowed' : 'View only', `${s.viewCount} ${s.viewCount === 1 ? 'view' : 'views'}`].join(' · ');

/** "24 Oct 2026, 6:00 pm" */
export const momentText = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

const ACTION: Record<ShareAccess['action'], string> = {
  view: 'Opened the share',
  view_file: 'Opened a file',
  download_file: 'Downloaded a file',
  denied_download: 'Tried to download; blocked',
};
export const actionText = (a: Pick<ShareAccess, 'action'>) => ACTION[a.action];

/** The kind of device in a browser's or app's description of itself; null when it can't be told. */
export function deviceText(userAgent: string | null): string | null {
  if (!userAgent) return null;
  if (/iPhone|iPad|CFNetwork|Darwin/i.test(userAgent)) return 'iPhone or iPad';
  if (/Android|okhttp/i.test(userAgent)) return 'Android';
  if (/Windows/i.test(userAgent)) return 'Windows';
  if (/Macintosh|Mac OS/i.test(userAgent)) return 'Mac';
  return /Linux/i.test(userAgent) ? 'Linux' : null;
}
