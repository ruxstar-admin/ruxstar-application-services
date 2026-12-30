import { apiDelete, apiGet, apiGetPage, apiPatch, apiPost, apiPostBytes, type WriteOptions } from '@/lib/api-client';
import type {
  Checkin,
  CheckinResult,
  ConsoleGym,
  ConsoleGymDetail,
  ConsoleGymFilter,
  DeskGym,
  DeskMembership,
  DeskStats,
  FreezeBody,
  GymCard,
  GymDetail,
  GymFilters,
  GymOffers,
  GymOffersBody,
  GymPass,
  GymRules,
  GymSetupInput,
  JoinBody,
  Joined,
  MembersView,
  Membership,
  MyMembershipsView,
  OfflineMemberInput,
  TrainerPick,
  VendorGym,
} from '@/types/gym';

const id = (value: string) => encodeURIComponent(value);
const UPLOAD_TIMEOUT_MS = 3 * 60_000;
const BASE = '/v1/gym';

const filterQuery = ({ womenOnly, ...rest }: GymFilters) => ({ ...rest, womenOnly: womenOnly ? 'true' : undefined });

/** `/v1/gym`: gyms and their plans, joining and paying, the customer's memberships, freezes, passes and check-ins. */
export const GymService = {
  rules: (token: string) => apiGet<GymRules>(`${BASE}/rules`, token),
  /** Near a point (`lat` and `lng`), one page with no cursor, nearest first. */
  list: (token: string, filters: GymFilters, cursor?: string) => apiGetPage<GymCard>(BASE, token, { ...filterQuery(filters), cursor }),
  get: (token: string, gymId: string) => apiGet<GymDetail>(`${BASE}/${id(gymId)}`, token),
  /** Coupons for the plan; with `code`, that code is checked too. */
  offers: (token: string, gymId: string, body: GymOffersBody) => apiPost<GymOffers>(`${BASE}/${id(gymId)}/offers`, { ...body }, token),
  /** Holds the membership for the checkout; a free trial is confirmed at once, with no checkout link. */
  join: (token: string, gymId: string, body: JoinBody, options: WriteOptions) => apiPost<Joined>(`${BASE}/${id(gymId)}/join`, { ...body }, token, options),
  memberships: (token: string, view: MyMembershipsView, cursor?: string) => apiGetPage<Membership>(`${BASE}/orders`, token, { view, cursor }),
  /** While it waits for payment, the API asks Cashfree whether it was paid. */
  membership: (token: string, membershipId: string) => apiGet<Membership>(`${BASE}/orders/${id(membershipId)}`, token),
  pay: (token: string, membershipId: string, returnTo: string) => apiPost<{ checkoutUrl: string }>(`${BASE}/orders/${id(membershipId)}/pay`, { returnTo }, token),
  /** Unpaid: dropped. Paid: only before it starts, refunded but for the platform fee (`refundIfCancelled`). */
  cancel: (token: string, membershipId: string, options: WriteOptions) => apiPost<Membership>(`${BASE}/orders/${id(membershipId)}/cancel`, {}, token, options),
  freeze: (token: string, membershipId: string, body: FreezeBody, options: WriteOptions) =>
    apiPost<Membership>(`${BASE}/orders/${id(membershipId)}/freeze`, { ...body }, token, options),
  /** Null to have no trainer. The gym is told. */
  setTrainer: (token: string, membershipId: string, trainer: TrainerPick | null, options: WriteOptions) =>
    apiPost<Membership>(`${BASE}/orders/${id(membershipId)}/trainer`, { trainer }, token, options),
  /** Ends a freeze early, or calls off one still to come; unused days go back to the plan. */
  unfreeze: (token: string, membershipId: string, options: WriteOptions) => apiPost<Membership>(`${BASE}/orders/${id(membershipId)}/unfreeze`, undefined, token, options),
  /** Only while the membership covers today. */
  pass: (token: string, membershipId: string) => apiGet<GymPass>(`${BASE}/orders/${id(membershipId)}/pass`, token),
  checkins: (token: string, membershipId: string, cursor?: string) => apiGetPage<Checkin>(`${BASE}/orders/${id(membershipId)}/checkins`, token, { cursor }),
};

/** `/v1/vendor/gym`: the owner's gyms with their photos, hours, facilities, trainers and plans. Writes return the whole gym. */
export const VendorGymService = {
  list: (token: string, businessId: string) => apiGetPage<VendorGym>(`/v1/vendor/gym/businesses/${id(businessId)}/gyms`, token),
  create: (token: string, businessId: string, body: GymSetupInput, options: WriteOptions) =>
    apiPost<VendorGym>(`/v1/vendor/gym/businesses/${id(businessId)}/gyms`, { ...body }, token, options),
  get: (token: string, gymId: string) => apiGet<VendorGym>(`/v1/vendor/gym/gyms/${id(gymId)}`, token),
  /** `plans` and `trainers` replace the whole list; a `venue` without `point` clears it. */
  update: (token: string, gymId: string, changes: Partial<GymSetupInput>) => apiPatch<VendorGym>(`/v1/vendor/gym/gyms/${id(gymId)}`, { ...changes }, token),
  /** Drafts that never had members. */
  remove: (token: string, gymId: string) => apiDelete<{ done: true }>(`/v1/vendor/gym/gyms/${id(gymId)}`, token),
  addPhoto: (token: string, gymId: string, jpeg: Uint8Array<ArrayBuffer>) =>
    apiPostBytes<VendorGym>(`/v1/vendor/gym/gyms/${id(gymId)}/photos`, { data: jpeg, type: 'image/jpeg' }, token, { timeoutMs: UPLOAD_TIMEOUT_MS }),
  removePhoto: (token: string, gymId: string, photoId: string) => apiDelete<VendorGym>(`/v1/vendor/gym/gyms/${id(gymId)}/photos/${id(photoId)}`, token),
  /** Refused with every missing item listed at once. */
  publish: (token: string, gymId: string, options: WriteOptions) => apiPost<VendorGym>(`/v1/vendor/gym/gyms/${id(gymId)}/publish`, undefined, token, options),
};

/** `/v1/gym/desk`: members, check-ins and the gym's numbers, for the owner and their team. */
export const GymDeskService = {
  gyms: (token: string) => apiGetPage<DeskGym>(`${BASE}/desk/gyms`, token).then((p) => p.items),
  members: (token: string, gymId: string, view: MembersView, cursor?: string) =>
    apiGetPage<DeskMembership>(`${BASE}/desk/gyms/${id(gymId)}/members`, token, { view, cursor }),
  /** Adds someone who joined and paid at the gym. */
  addOffline: (token: string, gymId: string, body: OfflineMemberInput, options: WriteOptions) =>
    apiPost<DeskMembership>(`${BASE}/desk/gyms/${id(gymId)}/members`, { ...body }, token, options),
  membership: (token: string, membershipId: string) => apiGet<DeskMembership>(`${BASE}/desk/orders/${id(membershipId)}`, token),
  /** What the member's QR code holds. Every outcome comes back as a result, not an error. */
  scan: (token: string, gymId: string, code: string, options: WriteOptions) =>
    apiPost<CheckinResult>(`${BASE}/desk/gyms/${id(gymId)}/checkins`, { code }, token, options),
  checkIn: (token: string, membershipId: string, options: WriteOptions) =>
    apiPost<CheckinResult>(`${BASE}/desk/orders/${id(membershipId)}/checkin`, undefined, token, options),
  /** Today's by default, newest first. */
  checkins: (token: string, gymId: string, date: string | undefined, cursor?: string) =>
    apiGetPage<Checkin>(`${BASE}/desk/gyms/${id(gymId)}/checkins`, token, { date, cursor }),
  /** The member is told. */
  setTrainer: (token: string, membershipId: string, trainer: TrainerPick | null, options: WriteOptions) =>
    apiPost<DeskMembership>(`${BASE}/desk/orders/${id(membershipId)}/trainer`, { trainer }, token, options),
  stats: (token: string, gymId: string) => apiGet<DeskStats>(`${BASE}/desk/gyms/${id(gymId)}/stats`, token),
  /** Before it starts; a full refund, platform fee included. The member sees the reason. */
  cancel: (token: string, membershipId: string, reason: string, options: WriteOptions) =>
    apiPost<DeskMembership>(`${BASE}/desk/orders/${id(membershipId)}/cancel`, { reason }, token, options),
};

/** `/v1/ruxstar/gym/gyms`: every gym for the console, and suspending or reinstating one. */
export const ConsoleGymService = {
  gyms: (token: string, filter: ConsoleGymFilter, cursor?: string) =>
    apiGetPage<ConsoleGym>('/v1/ruxstar/gym/gyms', token, { ...filter, q: filter.q?.trim() || undefined, cursor }),
  gym: (token: string, gymId: string) => apiGet<ConsoleGymDetail>(`/v1/ruxstar/gym/gyms/${id(gymId)}`, token),
  /** Memberships not started yet are refunded in full. */
  suspend: (token: string, gymId: string, reason: string, options: WriteOptions) =>
    apiPost<{ gym: VendorGym; refunded: number }>(`/v1/ruxstar/gym/gyms/${id(gymId)}/suspend`, { reason }, token, options),
  /** Live again if it was published, a draft if not; `refunded` is 0. */
  reinstate: (token: string, gymId: string, options: WriteOptions) =>
    apiPost<{ gym: VendorGym; refunded: number }>(`/v1/ruxstar/gym/gyms/${id(gymId)}/reinstate`, undefined, token, options),
};
