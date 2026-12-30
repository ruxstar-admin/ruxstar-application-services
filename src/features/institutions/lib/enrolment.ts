import { dayOf, realDay, todayInIndia } from '@/features/certificates/lib/certificates';
import type { ConsentScope, CorrectionField, Enrolment, JoinBody, JoinRequestPatch, RosterMatch, RosterRow, RosterStatus } from '@/types/institution';
import { dayText, sentence } from './institution';

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'error';

/** What a student can let the college see, in the order the form shows them. */
export const SCOPES: { key: ConsentScope; label: string; detail: string }[] = [
  { key: 'profile', label: 'Profile', detail: 'Your name, photo, course and roll number' },
  { key: 'academic_records', label: 'Academic records', detail: 'How many certificates and marksheets it gave you' },
  { key: 'achievements', label: 'Achievements', detail: 'How many achievements it gave you' },
  { key: 'reviews', label: 'Reviews', detail: 'How many academic reviews it gave you' },
];
const SCOPE_LABEL = Object.fromEntries(SCOPES.map((s) => [s.key, s.label])) as Record<ConsentScope, string>;

/** "Profile, Academic records" */
export const scopeText = (scope: ConsentScope[]) => SCOPES.filter((s) => scope.includes(s.key)).map((s) => SCOPE_LABEL[s.key]).join(', ') || 'Nothing';

export const FIELD_LABEL: Record<CorrectionField, string> = {
  rollNo: 'Roll number',
  course: 'Course',
  batch: 'Batch',
  year: 'Year of study',
  enrollmentStart: 'Start date',
  enrollmentEnd: 'End date',
  consentScope: 'What you share',
};
export const FIELD_OPTIONS = (Object.keys(FIELD_LABEL) as CorrectionField[]).map((key) => ({ key, label: FIELD_LABEL[key] }));
export const fieldsText = (fields: string[]) => fields.map((f) => FIELD_LABEL[f as CorrectionField] ?? f).join(', ');

/** The last moment of a day in India, as the API takes it. */
export const endOfDay = (day: string) => new Date(`${day}T23:59:59+05:30`).toISOString();
export const dayIn = (iso: string | null) => (iso ? todayInIndia(Date.parse(iso)) : '');

export interface JoinDraft {
  rollNo: string;
  course: string;
  batch: string;
  year: string;
  /** Days are `YYYY-MM-DD` or empty. */
  enrollmentStart: string;
  enrollmentEnd: string;
  scope: ConsentScope[];
  accessUntil: string;
}

export const emptyJoin: JoinDraft = {
  rollNo: '',
  course: '',
  batch: '',
  year: '',
  enrollmentStart: '',
  enrollmentEnd: '',
  scope: ['profile', 'academic_records'],
  accessUntil: '',
};

/** A request sent before, to fix and send again. */
export const joinDraftOf = (e: Enrolment): JoinDraft => ({
  rollNo: e.rollNo ?? '',
  course: e.course ?? '',
  batch: e.batch ?? '',
  year: e.year?.toString() ?? '',
  enrollmentStart: e.enrollmentStart ?? '',
  enrollmentEnd: e.enrollmentEnd ?? '',
  scope: e.consentScope,
  accessUntil: dayIn(e.consentExpiresAt),
});

export type JoinErrors = Partial<Record<keyof JoinDraft, string>>;

/** What to fix before a request can be sent. Only what the student shares is required. */
export function joinErrors(d: JoinDraft, now = Date.now()): JoinErrors {
  const errors: JoinErrors = {};
  const year = d.year.trim();
  if (d.rollNo.trim().length > 40) errors.rollNo = 'Up to 40 characters.';
  if (d.course.trim().length > 80) errors.course = 'Up to 80 characters.';
  if (d.batch.trim().length > 40) errors.batch = 'Up to 40 characters.';
  if (year && !(Number.isInteger(Number(year)) && Number(year) >= 1 && Number(year) <= 10)) errors.year = 'Enter a year from 1 to 10, or leave it blank.';
  if (d.enrollmentStart && !realDay(d.enrollmentStart)) errors.enrollmentStart = 'Use a real date.';
  if (d.enrollmentEnd && !realDay(d.enrollmentEnd)) errors.enrollmentEnd = 'Use a real date.';
  else if (d.enrollmentEnd && d.enrollmentStart && !errors.enrollmentStart && d.enrollmentEnd < d.enrollmentStart) {
    errors.enrollmentEnd = 'The end can’t be before the start.';
  }
  if (!d.scope.length) errors.scope = 'Choose at least one thing to share.';
  if (d.accessUntil && !(realDay(d.accessUntil) && d.accessUntil >= todayInIndia(now))) errors.accessUntil = 'Use a date from today.';
  return errors;
}

/** The join request to send. Only for a draft without errors. */
export function joinBody(d: JoinDraft): JoinBody {
  const { consentScope, consentExpiresAt, ...details } = resubmitBody(d);
  const given = Object.fromEntries(Object.entries(details).filter(([, v]) => v !== null)) as JoinBody;
  return { ...given, consentScope, ...(consentExpiresAt ? { consentExpiresAt } : {}) };
}

/** The whole request again, with null for what was cleared. */
export const resubmitBody = (d: JoinDraft): JoinRequestPatch => ({
  rollNo: d.rollNo.trim() || null,
  course: d.course.trim() || null,
  batch: d.batch.trim() || null,
  year: d.year.trim() ? Number(d.year) : null,
  enrollmentStart: d.enrollmentStart || null,
  enrollmentEnd: d.enrollmentEnd || null,
  consentScope: d.scope,
  consentExpiresAt: d.accessUntil ? endOfDay(d.accessUntil) : null,
});

/** "The college sent your request back. Fix Roll number: it isn't on our list." */
export const correctionText = (e: Pick<Enrolment, 'correctionFields' | 'reason'>) =>
  sentence(`The college sent your request back. Fix ${fieldsText(e.correctionFields) || 'it'}`, e.reason);

type Status = Pick<Enrolment, 'status' | 'departureKind'>;

/** The state in one badge. Graduates are alumni; anyone else who left is a former student. */
export function enrolmentBadge({ status, departureKind }: Status): { label: string; tone: Tone } {
  if (status === 'requested') return { label: 'Pending', tone: 'warning' };
  if (status === 'correction_requested') return { label: 'Needs a fix', tone: 'warning' };
  if (status === 'rejected') return { label: 'Turned down', tone: 'error' };
  if (status === 'active') return { label: 'Verified student', tone: 'success' };
  return departureKind === 'alumni' ? { label: 'Alumni', tone: 'accent' } : { label: 'Former student', tone: 'neutral' };
}

const END_TEXT: Record<NonNullable<Enrolment['endReason']>, string> = {
  left: 'Left',
  removed: 'Removed by the college',
  switched: 'Moved to another college',
  graduated: 'Graduated',
  course_ended: 'Course ended',
};

/** "Graduated on 22 Dec 2026"; null while the link is live. */
export const endText = (e: Pick<Enrolment, 'endAt' | 'endReason'>) => (e.endAt ? `${END_TEXT[e.endReason ?? 'left']} on ${dayText(e.endAt)}` : null);

type Access = Pick<Enrolment, 'status' | 'accessActive' | 'consentScope' | 'consentExpiresAt' | 'consentWithdrawnAt' | 'endAt'>;

/** What the college can see now, for the student and its representatives. */
export function accessText(e: Access): string {
  if (e.status === 'requested' || e.status === 'correction_requested') return 'No access until the request is approved.';
  if (e.status === 'rejected') return 'No access: the request was turned down.';
  if (e.status === 'ended') return e.endAt ? `Access ended on ${dayText(e.endAt)}.` : 'Access has ended.';
  if (e.accessActive) return `${scopeText(e.consentScope)}${e.consentExpiresAt ? `, until ${dayText(e.consentExpiresAt)}` : ', while linked'}.`;
  if (e.consentWithdrawnAt) return `Access was withdrawn on ${dayText(e.consentWithdrawnAt)}.`;
  return e.consentExpiresAt ? `Access ran out on ${dayText(e.consentExpiresAt)}.` : 'No access now.';
}

/** How a request compares with the college's roster; null when it has none. */
export function rosterNotice(m: RosterMatch | null): { tone: 'success' | 'warning' | 'error'; text: string } | null {
  if (!m || m.status === 'no_roster') return null;
  if (m.status === 'match') {
    const who = [m.studentName, m.courseEndDate && `course ends ${dayOf(m.courseEndDate)}`].filter(Boolean).join(', ');
    return { tone: 'success', text: `Matches your roster${who ? `: ${who}` : ''}.` };
  }
  if (m.status === 'ambiguous') return { tone: 'error', text: `${m.reason ?? 'More than one roster row matches.'} Fix the roster to approve it.` };
  return { tone: 'warning', text: m.reason ?? sentence('Doesn’t match your roster', fieldsText(m.mismatchedFields)) };
}

export const ROSTER_STATUS: Record<RosterStatus, { label: string; tone: Tone }> = {
  active: { label: 'Studying', tone: 'success' },
  graduated: { label: 'Graduated', tone: 'accent' },
  inactive: { label: 'Inactive', tone: 'neutral' },
};
export const ROSTER_STATUS_OPTIONS = (Object.keys(ROSTER_STATUS) as RosterStatus[]).map((key) => ({ key, label: ROSTER_STATUS[key].label }));

export type RosterDraft = Record<Exclude<keyof RosterRow, 'status'>, string> & { status: RosterStatus };

export const rosterDraftOf = (r?: RosterRow): RosterDraft => ({
  rollNo: r?.rollNo ?? '',
  course: r?.course ?? '',
  batch: r?.batch ?? '',
  studentName: r?.studentName ?? '',
  courseEndDate: r?.courseEndDate ?? '',
  status: r?.status ?? 'active',
});

/** A roster row to save, or what to fix. */
export function checkRosterRow(d: RosterDraft): { row: RosterRow; errors: Partial<Record<keyof RosterDraft, string>> } {
  const row: RosterRow = {
    rollNo: d.rollNo.trim(),
    course: d.course.trim(),
    batch: d.batch.trim(),
    studentName: d.studentName.trim() || null,
    courseEndDate: d.courseEndDate || null,
    status: d.status,
  };
  const errors: Partial<Record<keyof RosterDraft, string>> = {};
  if (!row.rollNo) errors.rollNo = 'Add the roll number.';
  if (!row.course) errors.course = 'Add the course.';
  if (!row.batch) errors.batch = 'Add the batch.';
  if (row.courseEndDate && !realDay(row.courseEndDate)) errors.courseEndDate = 'Use a real date.';
  return { row, errors };
}

/** Why a new course end date can't be saved, or null. It has to be from today and later than the one set now. */
export function courseEndProblem(day: string, current: string | null, now = Date.now()): string | null {
  if (!realDay(day) || day < todayInIndia(now)) return 'Use a date from today.';
  return current && day <= dayIn(current) ? `Use a date after ${dayText(current)}.` : null;
}

/** Said before leaving a college, wherever the app offers it. */
export const EXIT_WARNING =
  'Its access to your details and its revenue share from your new purchases end immediately. Records it issued stay in your passport. To come back, you ask to join again.';
