import { apiDelete, apiGet, apiGetPage, apiPatch, apiPost, apiPut, type WriteOptions } from '@/lib/api-client';
import type { Community } from '@/types/community';
import type {
  Ambassador,
  AmbassadorApplication,
  AmbassadorApply,
  AmbassadorPosition,
  AmbassadorStatus,
  BankBody,
  Institution,
  InstitutionCard,
  InstitutionCreate,
  InstitutionEarnings,
  InstitutionFilters,
  InstitutionPatch,
  InstitutionPayout,
  JoinBody,
  JoinRequestPatch,
  CorrectionField,
  MyInstitutions,
  MyRep,
  Rep,
  RepAdd,
  RepProof,
  RosterEntry,
  RosterRow,
  RosterStatus,
  RosterUpload,
  Statement,
  StatementMonth,
  StudentAccess,
  StudentFilters,
  StudentLink,
  WelcomeKit,
} from '@/types/institution';

type Done = { done: true };

const BASE = '/v1/social/institutions';
const one = (id: string) => `${BASE}/${encodeURIComponent(id)}`;
const request = (id: string, requestId: string) => `${one(id)}/requests/${encodeURIComponent(requestId)}`;
const student = (id: string, userId: string) => `${one(id)}/students/${encodeURIComponent(userId)}`;
const rosterRow = (id: string, entryId: string) => `${one(id)}/roster/${encodeURIComponent(entryId)}`;

/**
 * `/v1/social/institutions`: verified colleges and schools, asking for one's page, joining as a student, and for its
 * verified representatives its page, clubs, students, representatives and money. Every write takes an idempotency key.
 */
export const InstitutionService = {
  /** Verified ones whose name starts with `q`, newest first. */
  list: (token: string, filters: InstitutionFilters, cursor?: string) =>
    apiGetPage<InstitutionCard>(BASE, token, { q: filters.q?.trim() || undefined, city: filters.city?.trim() || undefined, type: filters.type, cursor }),
  mine: (token: string) => apiGet<MyInstitutions>(`${BASE}/me`, token),
  get: (token: string, id: string) => apiGet<Institution>(one(id), token),
  /** You become its first representative once Ruxstar checks you. Up to 3 waiting at once. */
  create: (token: string, body: InstitutionCreate, options: WriteOptions) => apiPost<Institution>(BASE, { ...body }, token, options),
  /** Verified representatives, or the person who asked for it while it waits. Changing a turned-down one sends it back to Ruxstar. */
  update: (token: string, id: string, body: InstitutionPatch, options: WriteOptions) => apiPatch<Institution>(one(id), { ...body }, token, options),

  clubs: (token: string, id: string, cursor?: string) => apiGetPage<Community>(`${one(id)}/clubs`, token, { cursor }),
  /** Verified representatives only; you become its admin. */
  startClub: (token: string, id: string, body: { name: string; about?: string }, options: WriteOptions) =>
    apiPost<Community>(`${one(id)}/clubs`, body, token, options),

  /** Asks to be its linked student. Being approved ends your link to any other institution. */
  join: (token: string, id: string, body: JoinBody, options: WriteOptions) => apiPost<StudentLink>(`${one(id)}/join`, { ...body }, token, options),
  /** Fixes your own open request and sends it again. */
  resubmit: (token: string, id: string, requestId: string, body: JoinRequestPatch, options: WriteOptions) =>
    apiPatch<StudentLink>(request(id, requestId), { ...body }, token, options),
  /** Ends your link, or takes back your request, one sent back for a correction too. */
  leave: (token: string, id: string, options: WriteOptions) => apiPost<Done>(`${one(id)}/leave`, undefined, token, options),

  representatives: (token: string, id: string) => apiGetPage<Rep>(`${one(id)}/representatives`, token),
  addRepresentative: (token: string, id: string, body: RepAdd, options: WriteOptions) =>
    apiPost<Rep>(`${one(id)}/representatives`, { ...body }, token, options),
  /** Your own record and proof, with Ruxstar's reason after a turn-down or removal. NOT_FOUND when you aren't one. */
  myRepresentative: (token: string, id: string) => apiGet<MyRep>(`${one(id)}/representatives/me`, token),
  /** Your own proof while Ruxstar hasn't verified you; after a turn-down it asks Ruxstar to check again. */
  sendMyProof: (token: string, id: string, body: RepProof, options: WriteOptions) =>
    apiPut<Rep>(`${one(id)}/representatives/me`, token, { ...body }, options),

  /** `q` (1 to 60 characters) matches a name, username or roll number. */
  requests: (token: string, id: string, filters: { q?: string; status?: 'requested' | 'correction_requested' | 'all' } = {}, cursor?: string) =>
    apiGetPage<StudentLink>(`${one(id)}/requests`, token, { q: filters.q?.trim() || undefined, status: filters.status, cursor }),
  /** `courseEndDate` is today or later, or null for none. */
  approve: (token: string, id: string, requestId: string, courseEndDate: string | null, options: WriteOptions) =>
    apiPost<StudentLink>(`${request(id, requestId)}/approve`, { courseEndDate }, token, options),
  /** The student fixes it and sends it again. `reason` is 5 to 300 characters. */
  requestCorrection: (token: string, id: string, requestId: string, body: { reason: string; fields: CorrectionField[] }, options: WriteOptions) =>
    apiPost<StudentLink>(`${request(id, requestId)}/request-correction`, { ...body }, token, options),
  /** The student reads the reason in their notification. */
  reject: (token: string, id: string, requestId: string, reason: string, options: WriteOptions) =>
    apiPost<StudentLink>(`${request(id, requestId)}/reject`, reason ? { reason } : {}, token, options),
  /** Linked students without `status`; `q` (1 to 60 characters) matches a name, username or roll number. */
  students: (token: string, id: string, filters: StudentFilters = {}, cursor?: string) =>
    apiGetPage<StudentLink>(`${one(id)}/students`, token, { q: filters.q?.trim() || undefined, status: filters.status, cursor }),
  /** A linked student with what they agreed to share. FORBIDDEN, with why, once they withdrew it, it ran out or they left. */
  student: (token: string, id: string, userId: string) => apiGet<StudentAccess>(student(id, userId), token),
  /** Later than the date set now. `reason` is 5 to 300 characters. */
  extendCourse: (token: string, id: string, userId: string, body: { courseEndDate: string; reason: string }, options: WriteOptions) =>
    apiPatch<StudentLink>(`${student(id, userId)}/course-end`, { ...body }, token, options),
  /** Ends their link as alumni. */
  graduate: (token: string, id: string, userId: string, options: WriteOptions) => apiPost<StudentLink>(`${student(id, userId)}/graduate`, undefined, token, options),
  /** Their link is kept as history, and they leave its clubs. */
  removeStudent: (token: string, id: string, userId: string, options: WriteOptions) => apiDelete<Done>(student(id, userId), token, undefined, options),

  /** The college's private list of students. `q` is 1 to 60 characters. */
  roster: (token: string, id: string, filters: { q?: string; status?: RosterStatus } = {}, cursor?: string) =>
    apiGetPage<RosterEntry>(`${one(id)}/roster`, token, { q: filters.q?.trim() || undefined, status: filters.status, cursor }),
  /** Adds rows, or updates those already there. A row that failed comes back with why. */
  addToRoster: (token: string, id: string, rows: RosterRow[], options: WriteOptions) => apiPost<RosterUpload>(`${one(id)}/roster`, { rows }, token, options),
  updateRoster: (token: string, id: string, entryId: string, body: Partial<RosterRow>, options: WriteOptions) =>
    apiPatch<RosterEntry>(rosterRow(id, entryId), { ...body }, token, options),
  removeFromRoster: (token: string, id: string, entryId: string, options: WriteOptions) => apiDelete<Done>(rosterRow(id, entryId), token, undefined, options),

  earnings: (token: string, id: string) => apiGet<InstitutionEarnings>(`${one(id)}/earnings`, token),
  /** Replaces the account set before; only its last 4 digits come back. */
  setBank: (token: string, id: string, body: BankBody, options: WriteOptions) => apiPut<InstitutionEarnings>(`${one(id)}/bank`, token, { ...body }, options),
  /** Up to 36 months with shares, newest first, on one page. */
  statements: (token: string, id: string) => apiGetPage<StatementMonth>(`${one(id)}/statements`, token),
  statement: (token: string, id: string, month: string) => apiGet<Statement>(`${one(id)}/statements/${encodeURIComponent(month)}`, token),
  /** What Ruxstar has paid the institution, newest first. */
  payouts: (token: string, id: string, cursor?: string) => apiGetPage<InstitutionPayout>(`${one(id)}/payouts`, token, { cursor }),

  /** A verified college's campus ambassadors, in position order, on one page. */
  ambassadors: (token: string, id: string) => apiGetPage<Ambassador>(`${one(id)}/ambassadors`, token),
  /** Its linked students apply for a position no one holds, one open application at a time. */
  applyAmbassador: (token: string, id: string, body: AmbassadorApply, options: WriteOptions) =>
    apiPost<AmbassadorApplication>(`${one(id)}/ambassadors/apply`, { ...body }, token, options),
  /** Your applications there, newest first, with the college's answers. */
  myAmbassador: (token: string, id: string) => apiGetPage<AmbassadorApplication>(`${one(id)}/ambassadors/me`, token),
  /** Takes back your open application. */
  withdrawAmbassador: (token: string, id: string, options: WriteOptions) =>
    apiPost<AmbassadorApplication>(`${one(id)}/ambassadors/withdraw`, undefined, token, options),
  /** Verified representatives: applications and ambassadors, open applications without `status`. */
  ambassadorApplications: (token: string, id: string, status?: AmbassadorStatus, cursor?: string) =>
    apiGetPage<AmbassadorApplication>(`${one(id)}/ambassador-applications`, token, { status, cursor }),
  /** Verified representatives back an open application; backing it again changes nothing. */
  endorseAmbassador: (token: string, id: string, applicationId: string, options: WriteOptions) =>
    apiPost<AmbassadorApplication>(`${one(id)}/ambassador-applications/${encodeURIComponent(applicationId)}/endorse`, undefined, token, options),
  /** Verified representatives make an applicant an ambassador until the last day of the term, `YYYY-MM-DD`. */
  approveAmbassador: (token: string, id: string, applicationId: string, until: string, options: WriteOptions) =>
    apiPost<AmbassadorApplication>(`${one(id)}/ambassador-applications/${encodeURIComponent(applicationId)}/approve`, { until }, token, options),
  /** Turns an application down, or removes an ambassador, with the reason they see. */
  endAmbassador: (token: string, id: string, applicationId: string, action: 'reject' | 'remove', reason: string, options: WriteOptions) =>
    apiPost<AmbassadorApplication>(`${one(id)}/ambassador-applications/${encodeURIComponent(applicationId)}/${action}`, { reason }, token, options),
  setAmbassadorTerm: (token: string, id: string, applicationId: string, until: string) =>
    apiPut<AmbassadorApplication>(`${one(id)}/ambassador-applications/${encodeURIComponent(applicationId)}/term`, token, { until }),
  /** Picks a linked student without an application. */
  pickAmbassador: (token: string, id: string, body: { userId: string; position: AmbassadorPosition; until: string; replaces?: string }, options: WriteOptions) =>
    apiPost<AmbassadorApplication>(`${one(id)}/ambassadors`, { ...body }, token, options),
  /** Its representatives: NOT_FOUND until Ruxstar sends it. */
  welcomeKit: (token: string, id: string) => apiGet<WelcomeKit>(`${one(id)}/welcome-kit`, token),
  /** Verified representatives: posts its announcement, with the poster, in the college community as you. */
  approveWelcomeKit: (token: string, id: string, options: WriteOptions) => apiPost<WelcomeKit>(`${one(id)}/welcome-kit/approve`, undefined, token, options),
  /** Verified representatives: `note` is 3 to 500 characters. */
  requestWelcomeKitChanges: (token: string, id: string, note: string, options: WriteOptions) =>
    apiPost<WelcomeKit>(`${one(id)}/welcome-kit/request-changes`, { note }, token, options),
};
