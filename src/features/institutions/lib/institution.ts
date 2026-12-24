import { MODULE_LABEL } from '@/features/admin/labels';
import { money } from '@/features/vendor/lib/pod';
import { ApiError } from '@/lib/api-error';
import type { ModuleName } from '@/types/admin';
import type {
  ExistingInstitution,
  Institution,
  InstitutionCard,
  InstitutionCreate,
  InstitutionPatch,
  InstitutionPerson,
  InstitutionStatus,
  InstitutionType,
  JoinBody,
  MyInstitutions,
  MyRep,
  Rep,
  RepProof,
  RepStatus,
  StatementEntry,
  StudentLink,
} from '@/types/institution';

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'error';

export const TYPE_LABEL: Record<InstitutionType, string> = {
  school: 'School',
  college: 'College',
  university: 'University',
  coaching: 'Coaching institute',
  other: 'Other',
};

export const TYPE_OPTIONS = (Object.keys(TYPE_LABEL) as InstitutionType[]).map((key) => ({ key, label: TYPE_LABEL[key] }));

export const INSTITUTION_STATUS: Record<InstitutionStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Waiting for Ruxstar', tone: 'warning' },
  verified: { label: 'Verified', tone: 'success' },
  rejected: { label: 'Turned down', tone: 'error' },
  suspended: { label: 'On hold', tone: 'error' },
};

export const REP_STATUS: Record<RepStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Waiting for Ruxstar', tone: 'warning' },
  verified: { label: 'Verified', tone: 'success' },
  rejected: { label: 'Turned down', tone: 'error' },
  revoked: { label: 'Removed', tone: 'neutral' },
};

/** "College · Hyderabad" */
export const cardLine = (card: Pick<InstitutionCard, 'type' | 'city'>) => `${TYPE_LABEL[card.type]} · ${card.city}`;

export const countLabel = (n: number, one: string, many: string) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;

/** "22 Dec 2026" */
export const dayText = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

/** "B.Tech CSE · Year 2 · Roll 21A91", or null with none of them. */
export const studentLine = (s: Pick<StudentLink, 'rollNo' | 'course' | 'year'>) =>
  [s.course, s.year ? `Year ${s.year}` : null, s.rollNo ? `Roll ${s.rollNo}` : null].filter(Boolean).join(' · ') || null;

export interface Pickable {
  person: InstitutionPerson;
  line: string;
}

/**
 * Who can be picked for an institution's club or certificate: its verified representatives whose name or username has `q`
 * in it, then its linked students (with `former`, then its former ones), each once. `students` are already searched for
 * `q` by the API, which also matches roll numbers.
 */
export function peopleToPick(reps: Pick<Rep, 'user' | 'status' | 'designation'>[], students: StudentLink[], q = '', { former = false } = {}): Pickable[] {
  const seen = new Set<string>();
  const wanted = q.trim().toLowerCase();
  const matches = (p: InstitutionPerson) => !wanted || p.name.toLowerCase().includes(wanted) || !!p.username?.toLowerCase().includes(wanted);
  const out: Pickable[] = [];
  const add = (person: InstitutionPerson, line: string) => {
    if (seen.has(person.id)) return;
    seen.add(person.id);
    out.push({ person, line });
  };
  for (const r of reps) if (r.status === 'verified' && matches(r.user)) add(r.user, `Representative · ${r.designation}`);
  for (const s of students) if (s.status === 'active') add(s.user, studentLine(s) ?? 'Student');
  if (former) for (const s of students) if (s.status === 'ended') add(s.user, ['Former student', studentLine(s)].filter(Boolean).join(' · '));
  return out;
}

/** "Ruxstar turned this down: No proof." — the reason ends the sentence, with a full stop unless it has one. */
export const sentence = (text: string, reason?: string | null) => {
  const why = reason?.trim();
  return why ? `${text}: ${why}${/[.!?]$/.test(why) ? '' : '.'}` : `${text}.`;
};

/** "Its representatives turned down your request on 22 Dec 2026: Roll number not found. You can ask again." */
export const turnedDownText = (reason: string | null, at: string) =>
  `${sentence(`Its representatives turned down your request on ${dayText(at)}`, reason)} You can ask again.`;

export interface WaitingRow {
  key: string;
  institution: InstitutionCard;
  note: string;
  badge: { label: string; tone: Tone };
}

/**
 * What waits on Ruxstar or on a college, for the top of your communities: institutions you asked for until they're verified
 * (then they're college communities you run), Ruxstar checking you as a representative, your requests to join as a student,
 * and recent turn-downs. Your own college is a community you're in, so it isn't here.
 */
export function waitingRows(mine: MyInstitutions): WaitingRow[] {
  const representing = mine.representing.flatMap(({ institution, status }): WaitingRow[] => {
    const key = `rep:${institution.id}`;
    if (!institution.communityId) {
      const badge = institution.status === 'rejected' ? { label: 'Turned down', tone: 'error' as const } : INSTITUTION_STATUS[institution.status];
      return [{ key, institution, note: `You asked Ruxstar to add it · ${cardLine(institution)}`, badge }];
    }
    if (status === 'pending' || status === 'rejected') return [{ key, institution, note: 'Ruxstar is checking you as its representative', badge: REP_STATUS[status] }];
    return [];
  });
  return [
    ...representing,
    ...mine.requests.map((r) => ({ key: `ask:${r.id}`, institution: r.institution, note: `You asked to join on ${dayText(r.requestedAt)}`, badge: { label: 'Asked', tone: 'warning' as const } })),
    ...mine.turnedDown.map((r) => ({
      key: `no:${r.id}`,
      institution: r.institution,
      note: r.reason ? `${r.reason} · ${dayText(r.decidedAt)}` : `Your request was turned down on ${dayText(r.decidedAt)}`,
      badge: { label: 'Turned down', tone: 'error' as const },
    })),
  ];
}

/** What you're told about being its representative; null once Ruxstar verified you. Without your record, no reason. */
export function repNotice(status: RepStatus, reason?: string | null): { tone: 'warning' | 'error' | 'info'; text: string } | null {
  if (status === 'pending') return { tone: 'warning', text: 'Ruxstar is checking that you speak for it. You can run the page once you’re verified.' };
  if (status === 'rejected') return { tone: 'error', text: `${sentence('Ruxstar couldn’t check that you speak for it', reason)} Send your proof again.` };
  if (status === 'revoked') return { tone: 'info', text: sentence('Ruxstar removed you as its representative', reason) };
  return null;
}

/** What the page says about the institution's state to its representatives; null once it is verified. */
export function statusNotice(i: Pick<Institution, 'status' | 'reason'>): { tone: 'warning' | 'error'; text: string } | null {
  if (i.status === 'pending') return { tone: 'warning', text: 'Ruxstar is checking this institution. Only its representatives can see this page until then.' };
  if (i.status === 'rejected') {
    return { tone: 'error', text: `${sentence('Ruxstar turned this down', i.reason)} Change the page to ask Ruxstar to check again.` };
  }
  if (i.status === 'suspended') return { tone: 'error', text: sentence('Ruxstar put this institution on hold', i.reason) };
  return null;
}

/**
 * What you can do as one of its representatives. Only verified representatives manage it; most of that also needs the
 * institution verified. The person who asked for it can change the page while it waits or after a turn-down.
 */
export function repAccess(i: Pick<Institution, 'status' | 'me'>) {
  const rep = i.me.representative;
  const verifiedRep = rep === 'verified';
  const live = i.status === 'verified';
  return {
    /** Shows the Manage section at all. */
    any: rep !== null,
    /** Representatives, students, join requests, earnings and statements to read. */
    read: verifiedRep,
    /** Approve students, start clubs, add representatives and set the bank account. */
    act: verifiedRep && live,
    edit: verifiedRep || (rep === 'pending' && (i.status === 'pending' || i.status === 'rejected')),
    /** Send or change your own proof. */
    proof: rep === 'pending' || rep === 'rejected',
  };
}

export interface JoinDraft {
  rollNo: string;
  course: string;
  year: string;
}

/** The join request's body, or what to fix. Every field is optional. */
export function checkJoin(d: JoinDraft): { body: JoinBody; errors: Partial<Record<keyof JoinDraft, string>> } {
  const errors: Partial<Record<keyof JoinDraft, string>> = {};
  const rollNo = d.rollNo.trim();
  const course = d.course.trim();
  const yearText = d.year.trim();
  const year = yearText ? Number(yearText) : null;
  if (rollNo.length > 40) errors.rollNo = 'Up to 40 characters.';
  if (course.length > 80) errors.course = 'Up to 80 characters.';
  if (year !== null && !(Number.isInteger(year) && year >= 1 && year <= 10)) errors.year = 'Enter a year from 1 to 10, or leave it blank.';
  return {
    body: { ...(rollNo ? { rollNo } : {}), ...(course ? { course } : {}), ...(year !== null ? { year } : {}) },
    errors,
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WEBSITE = /^https?:\/\/\S+$/;

/** Adds `https://` when a website is typed without it. */
export const tidyWebsite = (text: string) => {
  const t = text.trim();
  if (!t) return '';
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
};

const between = (text: string, min: number, max: number) => text.length >= min && text.length <= max;

export interface ProofDraft {
  designation: string;
  officialEmail: string;
  proof: string;
}

/** Problems with someone's designation, official email and proof. */
export function checkProof(d: ProofDraft): Partial<Record<keyof ProofDraft, string>> {
  const errors: Partial<Record<keyof ProofDraft, string>> = {};
  if (!between(d.designation.trim(), 2, 80)) errors.designation = 'Their role there, 2 to 80 characters, like Principal.';
  const email = d.officialEmail.trim();
  if (email && (email.length > 120 || !EMAIL.test(email))) errors.officialEmail = 'Enter an email address, or leave it blank.';
  if (!between(d.proof.trim(), 5, 1000)) errors.proof = 'Tell Ruxstar how to check, 5 to 1,000 characters.';
  return errors;
}

export interface PageDraft {
  name: string;
  type: InstitutionType;
  city: string;
  address: string;
  about: string;
  website: string;
  registrationNo: string;
}

/** Problems with the institution's own details. */
export function checkPage(d: PageDraft): Partial<Record<keyof PageDraft, string>> {
  const errors: Partial<Record<keyof PageDraft, string>> = {};
  if (!between(d.name.trim(), 3, 120)) errors.name = 'Enter its full name, 3 to 120 characters.';
  if (!between(d.city.trim(), 2, 60)) errors.city = 'Enter the city.';
  if (!between(d.address.trim(), 5, 300)) errors.address = 'Enter the address, 5 to 300 characters.';
  if (d.about.trim().length > 2000) errors.about = 'Up to 2,000 characters.';
  const website = tidyWebsite(d.website);
  if (website && (website.length > 200 || !WEBSITE.test(website))) errors.website = 'Enter a web address, like https://college.edu.in.';
  const reg = d.registrationNo.trim();
  if (reg && !between(reg, 2, 60)) errors.registrationNo = '2 to 60 characters, or leave it blank.';
  return errors;
}

/** Someone's proof as the API takes it: blanks left out. */
export const proofBody = (d: ProofDraft, photoIds: string[]) => {
  const email = d.officialEmail.trim();
  return {
    designation: d.designation.trim(),
    ...(email ? { officialEmail: email } : {}),
    proof: d.proof.trim(),
    ...(photoIds.length ? { proofPhotoIds: photoIds } : {}),
  };
};

export const proofDraftOf = (r: Pick<MyRep, 'designation' | 'officialEmail' | 'proof'>): ProofDraft => ({
  designation: r.designation,
  officialEmail: r.officialEmail ?? '',
  proof: r.proof,
});

/**
 * Your own proof sent again. A cleared email goes as null. The photos Ruxstar already has come back without upload ids, so
 * they stay by leaving `proofPhotoIds` out; `photoIds` replaces them.
 */
export const repProofBody = (d: ProofDraft, photoIds?: string[]): RepProof => ({
  designation: d.designation.trim(),
  officialEmail: d.officialEmail.trim() || null,
  proof: d.proof.trim(),
  ...(photoIds ? { proofPhotoIds: photoIds } : {}),
});

/** Asking for an institution's page: its details, an optional logo, and your proof. */
export function createBody(page: PageDraft, proof: ProofDraft, photos: { logoId?: string; proofPhotoIds: string[] }): InstitutionCreate {
  const about = page.about.trim();
  const website = tidyWebsite(page.website);
  const registrationNo = page.registrationNo.trim();
  return {
    name: page.name.trim(),
    type: page.type,
    city: page.city.trim(),
    address: page.address.trim(),
    ...(about ? { about } : {}),
    ...(website ? { website } : {}),
    ...(registrationNo ? { registrationNo } : {}),
    ...(photos.logoId ? { logoId: photos.logoId } : {}),
    ...proofBody(proof, photos.proofPhotoIds),
  };
}

type PageFieldsOf = Pick<Institution, 'name' | 'type' | 'city' | 'address' | 'about' | 'website' | 'registrationNo'>;

export const pageDraftOf = (i: PageFieldsOf): PageDraft => ({
  name: i.name,
  type: i.type,
  city: i.city,
  address: i.address,
  about: i.about,
  website: i.website ?? '',
  registrationNo: i.registrationNo ?? '',
});

/** Only what changed; a cleared website or registration number goes as null. */
export function patchBody(before: PageFieldsOf, d: PageDraft): InstitutionPatch {
  const patch: InstitutionPatch = {};
  const name = d.name.trim();
  const city = d.city.trim();
  const address = d.address.trim();
  const about = d.about.trim();
  const website = tidyWebsite(d.website) || null;
  const registrationNo = d.registrationNo.trim() || null;
  if (name !== before.name) patch.name = name;
  if (d.type !== before.type) patch.type = d.type;
  if (city !== before.city) patch.city = city;
  if (address !== before.address) patch.address = address;
  if (about !== before.about) patch.about = about;
  if (website !== before.website) patch.website = website;
  if (registrationNo !== before.registrationNo) patch.registrationNo = registrationNo;
  return patch;
}

const INSTITUTION_STATUSES: readonly InstitutionStatus[] = ['pending', 'verified', 'rejected', 'suspended'];

/** The institution a new page or a change copies, from the API's CONFLICT: the same name and city, or registration number. */
export function duplicateOf(err: unknown): { field: 'name' | 'registrationNo'; existing: ExistingInstitution } | null {
  if (!(err instanceof ApiError) || err.kind !== 'conflict') return null;
  for (const detail of err.details) {
    const found = detail.existing as Partial<ExistingInstitution> | undefined;
    if (!found || typeof found.id !== 'string' || typeof found.name !== 'string' || !INSTITUTION_STATUSES.includes(found.status as InstitutionStatus)) continue;
    return {
      field: detail.path?.endsWith('registrationNo') ? 'registrationNo' : 'name',
      existing: { id: found.id, name: found.name, status: found.status as InstitutionStatus, communityId: typeof found.communityId === 'string' ? found.communityId : null },
    };
  }
  return null;
}

/** What to tell someone adding a college that's already on Ruxstar, and where its button goes. */
export function duplicateCopy(found: { field: 'name' | 'registrationNo'; existing: ExistingInstitution }): {
  title: string;
  message: string;
  communityId: string | null;
} {
  const { existing } = found;
  const why = found.field === 'registrationNo' ? 'It has the same registration number.' : 'It has the same name in the same city.';
  if (existing.status === 'verified' && existing.communityId) {
    return {
      title: 'This college is already on Ruxstar',
      message: `${existing.name} has its community here. ${why} Join it as a student, or ask its representatives to add you as one of them.`,
      communityId: existing.communityId,
    };
  }
  return {
    title: 'This college is already waiting for review',
    message: `Someone already asked for ${existing.name}’s page and Ruxstar is looking at it. ${why} Once it’s verified, ask its representatives to add you.`,
    communityId: null,
  };
}

export interface BankDraft {
  holderName: string;
  accountNumber: string;
  confirm: string;
  ifsc: string;
}

export function checkBank(d: BankDraft): Partial<Record<keyof BankDraft, string>> {
  const errors: Partial<Record<keyof BankDraft, string>> = {};
  if (!between(d.holderName.trim(), 2, 100)) errors.holderName = 'Enter the name on the account.';
  if (!/^\d{9,18}$/.test(d.accountNumber)) errors.accountNumber = 'Account numbers have 9 to 18 digits.';
  else if (d.confirm !== d.accountNumber) errors.confirm = 'The two numbers do not match.';
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(d.ifsc)) errors.ifsc = 'An IFSC has 11 characters, like YESB0000262.';
  return errors;
}

/** "December 2026" from "2026-12". */
export const monthLabel = (month: string) => {
  const [year, m] = month.split('-').map(Number);
  if (!year || !m) return month;
  return new Date(Date.UTC(year, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
};

/** Where a student bought, in the app's words. */
export const moduleLabel = (module: string) => (Object.hasOwn(MODULE_LABEL, module) ? MODULE_LABEL[module as ModuleName] : module);

/** A statement line in words: a share or a refund of a student's purchase, or the money from a booking for one of its communities' events. */
export function entryText(entry: StatementEntry): { title: string; detail: string } {
  if (entry.kind === 'tickets') {
    const event = entry.event;
    return {
      title: event ? `Tickets · ${event.title}` : 'Tickets',
      detail: [event?.community.name, event ? `Booking #${event.orderNo}` : null, dayText(entry.purchasedAt)].filter(Boolean).join(' · '),
    };
  }
  const where = moduleLabel(entry.module);
  return {
    title: entry.kind === 'clawback' ? `Refund · ${where}` : where,
    detail: `Bought ${dayText(entry.purchasedAt)} · ${entry.percent}% of ${money(Math.abs(entry.commission))} commission`,
  };
}

/** "+₹12.50" for a share, "−₹12.50" for a clawback. */
export const signedMoney = (paise: number) => `${paise < 0 ? '−' : '+'}${money(Math.abs(paise))}`;

/** Rupees from paise, with a minus only below zero, as a month's balance can be after refunds. */
export const amountText = (paise: number) => (paise < 0 ? `−${money(-paise)}` : money(paise));
