import { apiDelete, apiGet, apiGetPage, apiGetText, apiPatch, apiPost, apiPut } from '@/lib/api-client';
import type {
  Access,
  AccountDetail,
  AccountRow,
  AccountStatus,
  Approval,
  ApprovalChange,
  AuditEntry,
  AuditFilter,
  BusinessCase,
  BusinessChange,
  CaseKind,
  CaseReviewer,
  CaseWork,
  BusinessFilter,
  BusinessRow,
  CourseFilter,
  EarningsFilter,
  EarningsRow,
  EarningsSummary,
  EventFilter,
  HeldOrder,
  ModuleName,
  ModulePatch,
  ModuleSettings,
  ModuleTester,
  Overview,
  PayoutStatus,
  PeopleFilter,
  Permission,
  PersonCase,
  ReportCase,
  ReportStatus,
  ReviewCase,
  ReviewStatus,
  ReviewTrack,
  StaffGrant,
  StaffMember,
  StaffPayout,
  CourierCharge,
  CourierPrices,
  DeliveryAct,
  DeliveryFilter,
  DeliveryKind,
  DeliveryReport,
  StaffDelivery,
  StaffDeliveryDetail,
  StaffRefund,
  UnmatchedPayment,
  Stats,
  Trends,
  TrendsFilter,
  StatsModule,
} from '@/types/admin';
import type { ConsoleClass, VendorCourse } from '@/types/coaching';
import type { CouponFunder, CouponPatch, ManagedCoupon, NewCoupon } from '@/types/coupon';
import type { VendorEvent } from '@/types/events';
import type { Parcel, StaffOrder } from '@/types/order';
import type { Team } from '@/types/team';
import type { Occupancy, ConsoleGround, ConsoleGroundDetail, ConsoleGroundFilter, ConsoleSport, VendorGround } from '@/types/turf';

export type SettleOutcome = 'refund_full' | 'refund_partial' | 'dismiss';

const keyed = (idempotencyKey: string) => ({ idempotencyKey });

/**
 * The Ruxstar console, `/v1/ruxstar`. The API checks every permission itself; `getAccess` only tells
 * the app which sections to show. Every write takes an idempotency key, reused when that action is retried.
 */
const deliveryPath = (act: DeliveryAct) => (act.do === 'claim' ? 'claims' : act.do === 'claim-close' ? `claims/${act.claimId}/close` : act.do);
const deliveryBody = (act: DeliveryAct) =>
  act.do === 'claim' ? { kind: act.kind, note: act.note } : act.do === 'claim-close' ? { result: act.result, note: act.note, ...(act.amount ? { amount: act.amount } : {}) } :
  act.do === 'courier-attempt' ? { do: act.answer, reason: act.reason } : act.do === 'courier-book' ? { courierId: act.courierId, charge: act.charge, ...(act.parcel ? { parcel: act.parcel } : {}) } : act.do === 'automatic' ? (act.parcel ? { parcel: act.parcel } : {}) : act.do === 'assign' || act.do === 'courier' ? act.body : act.do === 'courier-cancel' || act.do === 'stop' || act.do === 'courier-back' ? { reason: act.reason } : act.do === 'handle' ? { on: act.on } : undefined;

export const AdminService = {
  getAccess: (token: string) => apiGet<Access>('/v1/ruxstar/access', token),
  getOverview: (token: string) => apiGet<Overview>('/v1/ruxstar/overview', token),
  /** Every dashboard number, or one module's with `module`. */
  stats: (token: string, module?: StatsModule) => apiGet<Stats>('/v1/ruxstar/stats', token, module ? { module } : undefined),

  reviewQueue: (token: string, status: ReviewStatus, track: ReviewTrack, cursor?: string, mine = false) =>
    apiGetPage<ReviewCase>('/v1/ruxstar/kyc', token, { status, track, cursor, ...(mine ? { assignee: 'me' } : {}) }),
  approveCase: (token: string, id: string, key: string) => apiPost<ReviewCase>(`/v1/ruxstar/kyc/${id}/approve`, undefined, token, keyed(key)),
  /** The reason (5 to 300 characters) is shown to the person, so it says what to fix. */
  rejectCase: (token: string, id: string, reason: string, key: string) =>
    apiPost<ReviewCase>(`/v1/ruxstar/kyc/${id}/reject`, { reason }, token, keyed(key)),
  /** A case on hold after too many rejections gets one more try; the person is told. */
  reopenCase: (token: string, id: string, key: string) => apiPost<ReviewCase>(`/v1/ruxstar/kyc/${id}/reopen`, undefined, token, keyed(key)),

  reports: (token: string, status: ReportStatus, cursor?: string, mine = false) =>
    apiGetPage<ReportCase>('/v1/ruxstar/reports', token, { status, cursor, ...(mine ? { assignee: 'me' } : {}) }),
  keepPost: (token: string, postId: string, key: string) => apiPost<ReportCase>(`/v1/ruxstar/reports/${postId}/keep`, undefined, token, keyed(key)),
  /** The author is notified with the reason. */
  removePost: (token: string, postId: string, reason: string, key: string) =>
    apiPost<ReportCase>(`/v1/ruxstar/reports/${postId}/remove`, { reason }, token, keyed(key)),
  peopleReports: (token: string, status: ReportStatus, cursor?: string, mine = false) =>
    apiGetPage<PersonCase>('/v1/ruxstar/reports/people', token, { status, cursor, ...(mine ? { assignee: 'me' } : {}) }),
  /** To act on the account instead, put it on hold; that closes these too. */
  dismissPerson: (token: string, userId: string, key: string) =>
    apiPost<PersonCase>(`/v1/ruxstar/reports/people/${userId}/dismiss`, undefined, token, keyed(key)),

  /** Print orders with a reported problem; `open` ones hold the shop's share. */
  orderProblems: (token: string, status: 'open' | 'resolved', cursor?: string) =>
    apiGetPage<StaffOrder>('/v1/ruxstar/reports/orders', token, { status, cursor }),
  /** `amount` (paise) is for `refund_partial` only. The note is shown to the customer and the shop. */
  settleOrder: (token: string, orderId: string, body: { outcome: SettleOutcome; amount?: number; note: string }, key: string) =>
    apiPost<StaffOrder>(`/v1/ruxstar/reports/orders/${orderId}/settle`, { ...body }, token, keyed(key)),

  findAccounts: (token: string, q: string, status?: AccountStatus, cursor?: string, { verified, ...extra }: PeopleFilter = {}) =>
    apiGetPage<AccountRow>('/v1/ruxstar/users', token, {
      q: q.trim() || undefined,
      status,
      cursor,
      ...(verified ? { verified: 'true' } : {}),
      ...extra,
    }),
  /** Counted live, by the same rules as `stats`. */
  trends: (token: string, filter: TrendsFilter) => apiGet<Trends>('/v1/ruxstar/trends', token, { ...filter }),
  getAccount: (token: string, id: string) => apiGet<AccountDetail>(`/v1/ruxstar/users/${id}`, token),
  suspend: (token: string, id: string, reason: string, key: string) =>
    apiPost<AccountDetail>(`/v1/ruxstar/users/${id}/suspend`, { reason }, token, keyed(key)),
  unlock: (token: string, id: string, key: string) => apiPost<AccountDetail>(`/v1/ruxstar/users/${id}/unlock`, undefined, token, keyed(key)),
  signOutEverywhere: (token: string, id: string, key: string) =>
    apiPost<AccountDetail>(`/v1/ruxstar/users/${id}/sign-out`, undefined, token, keyed(key)),

  staff: (token: string) => apiGet<StaffMember[]>('/v1/ruxstar/staff', token),
  saveStaff: (token: string, userId: string, grant: StaffGrant, key: string) =>
    apiPut<StaffMember>(`/v1/ruxstar/staff/${userId}`, token, { ...grant }, keyed(key)),
  removeStaff: (token: string, userId: string, key: string) => apiDelete<StaffMember>(`/v1/ruxstar/staff/${userId}`, token, undefined, keyed(key)),

  caseWork: (token: string, kind: CaseKind, ids: string[]) => apiGet<CaseWork[]>(`/v1/ruxstar/cases/${kind}`, token, { ids: ids.join(',') }),
  caseReviewers: (token: string, kind: CaseKind, id: string) => apiGet<CaseReviewer[]>(`/v1/ruxstar/cases/${kind}/${id}/reviewers`, token),
  assignCase: (token: string, kind: CaseKind, id: string, assigneeId: string | null, key: string) =>
    apiPut<CaseWork>(`/v1/ruxstar/cases/${kind}/${id}/assignee`, token, { assigneeId }, keyed(key)),

  approvals: (token: string, status: Approval['status'], cursor?: string) => apiGetPage<Approval>('/v1/ruxstar/approvals', token, { status, cursor }),
  /** Nothing changes until a second person approves it. */
  askApproval: (token: string, ask: ApprovalChange, reason: string, key: string) => apiPost<Approval>('/v1/ruxstar/approvals', { ...ask, reason }, token, keyed(key)),
  decideApproval: (token: string, id: string, approve: boolean, note: string | undefined, key: string) =>
    apiPost<Approval>(`/v1/ruxstar/approvals/${id}/decide`, { approve, ...(note ? { note } : {}) }, token, keyed(key)),

  payouts: (token: string, status: PayoutStatus, cursor?: string, paidSince?: string) =>
    apiGetPage<StaffPayout>('/v1/ruxstar/payouts', token, { status, cursor, paidSince }),
  /** Asks Cashfree now; it is sent again only if Cashfree never got it. */
  checkPayout: (token: string, id: string) => apiPost<StaffPayout>(`/v1/ruxstar/payouts/${id}/check`, undefined, token),
  heldOrders: (token: string, orderNo?: number, cursor?: string, balances?: { module?: string }) =>
    apiGetPage<HeldOrder>('/v1/ruxstar/held-orders', token, {
      orderNo,
      cursor,
      ...(balances ? { balances: 'true', module: balances.module } : {}),
    }),
  podOrders: (token: string, when?: 'today' | 'week' | 'open', cursor?: string) =>
    apiGetPage<{ id: string; orderNo: number; status: string; createdAt: string }>('/v1/ruxstar/pod-orders', token, { when, cursor }),
  /** The reason (5 to 300 characters) goes to the audit log; the vendor is told it was released early. */
  releaseHeld: (token: string, id: string, reason: string, key: string) =>
    apiPost<{ id: string; orderNo: number; amount: number; releasedAt: string }>(`/v1/ruxstar/held-orders/${id}/release`, { reason }, token, keyed(key)),

  earnings: (token: string, filter: EarningsFilter, cursor?: string) => apiGetPage<EarningsRow>('/v1/ruxstar/earnings', token, { ...filter, cursor }),
  earningsSummary: (token: string, filter: EarningsFilter) => apiGet<EarningsSummary>('/v1/ruxstar/earnings/summary', token, { ...filter }),
  /** Admins only. Payments from now on are estimated at it; no money moves. */
  setGatewayRate: (token: string, bps: number, key: string) =>
    apiPut<Pick<EarningsSummary, 'rate'>>('/v1/ruxstar/earnings/gateway-rate', token, { bps }, keyed(key)),

  refunds: (token: string, status: 'failed' | 'pending') => apiGetPage<StaffRefund>('/v1/ruxstar/refunds', token, { status }),
  /** Cashfree is asked about the last attempt first, so the customer is never refunded twice. */
  retryRefund: (token: string, refund: StaffRefund, key: string) =>
    apiPost<StaffRefund>(`/v1/ruxstar/refunds/${refund.id}/retry`, { module: refund.module }, token, keyed(key)),
  deliveries: (token: string, filter: DeliveryFilter) => apiGetPage<StaffDelivery>('/v1/ruxstar/deliveries', token, { ...filter }),
  /** Asked from Shiprocket each time; nothing is booked. */
  courierPrices: (token: string, kind: DeliveryKind, id: string, parcel?: Parcel) =>
    apiPost<CourierPrices>(`/v1/ruxstar/deliveries/${kind}/${id}/courier-prices`, parcel ? { parcel } : {}, token),
  /** A report only: nothing is taken or given back. */
  courierCharges: (token: string) => apiGetPage<CourierCharge>('/v1/ruxstar/courier-charges', token),
  deliveryReport: (token: string, days: number, city?: string) => apiGet<DeliveryReport>(`/v1/ruxstar/delivery-report?days=${days}${city ? `&city=${encodeURIComponent(city)}` : ''}`, token),
  delivery: (token: string, kind: DeliveryKind, id: string) => apiGet<StaffDeliveryDetail>(`/v1/ruxstar/deliveries/${kind}/${id}`, token),
  /** Sends the order again, by a rider, the shop or a courier, or stops the way it is going. An order never goes two ways at once. */
  actOnDelivery: (token: string, kind: DeliveryKind, id: string, act: DeliveryAct, key: string) =>
    apiPost<StaffDeliveryDetail>(`/v1/ruxstar/deliveries/${kind}/${id}/${deliveryPath(act)}`, deliveryBody(act), token, keyed(key)),
  unmatchedPayments: (token: string) => apiGetPage<UnmatchedPayment>('/v1/ruxstar/unmatched-payments', token),

  /** Ruxstar's coupons (the default) or vendors', or the one with this code. */
  coupons: (token: string, funder: CouponFunder, code?: string, cursor?: string) =>
    apiGetPage<ManagedCoupon>('/v1/ruxstar/coupons', token, { funder, code, cursor }),
  /** Ruxstar pays for the discount; it works at every print shop. The code and discount can't change later. */
  createCoupon: (token: string, body: NewCoupon, key: string) => apiPost<ManagedCoupon>('/v1/ruxstar/coupons', { ...body }, token, keyed(key)),
  /** On a vendor's coupon only `active` can change. */
  updateCoupon: (token: string, id: string, patch: CouponPatch) => apiPatch<ManagedCoupon>(`/v1/ruxstar/coupons/${id}`, { ...patch }, token),

  modules: (token: string) => apiGet<ModuleSettings[]>('/v1/ruxstar/modules', token),
  updateModule: (token: string, module: ModuleName, patch: ModulePatch, key: string) =>
    apiPatch<ModuleSettings>(`/v1/ruxstar/modules/${module}`, { ...patch }, token, keyed(key)),
  /** Who can use the module while it's switched off, besides Ruxstar staff. */
  testers: (token: string, module: ModuleName) => apiGet<ModuleTester[]>(`/v1/ruxstar/modules/${module}/testers`, token),
  /** Takes effect within seconds; adding someone twice changes nothing. Answers the whole list. */
  addTester: (token: string, module: ModuleName, userId: string, key: string) =>
    apiPut<ModuleTester[]>(`/v1/ruxstar/modules/${module}/testers/${userId}`, token, undefined, keyed(key)),
  /** What they booked or set up stays as it is. Answers the whole list. */
  removeTester: (token: string, module: ModuleName, userId: string, key: string) =>
    apiDelete<ModuleTester[]>(`/v1/ruxstar/modules/${module}/testers/${userId}`, token, undefined, keyed(key)),

  businesses: (token: string, filter: BusinessFilter, cursor?: string) =>
    apiGetPage<BusinessRow>('/v1/ruxstar/businesses', token, { ...filter, q: filter.q?.trim() || undefined, cursor }),
  getBusiness: (token: string, id: string) => apiGet<BusinessCase>(`/v1/ruxstar/businesses/${id}`, token),
  /** Admins only; staff get APPROVAL_NEEDED and ask a second person. The vendor reads the reason. */
  correctBusiness: (token: string, id: string, change: BusinessChange, reason: string, key: string) =>
    apiPatch<BusinessCase>(`/v1/ruxstar/businesses/${id}`, { change, reason }, token, keyed(key)),
  /** The vendor is told the reason. */
  holdBusiness: (token: string, id: string, reason: string, key: string) =>
    apiPost<BusinessCase>(`/v1/ruxstar/businesses/${id}/suspend`, { reason }, token, keyed(key)),
  restoreBusiness: (token: string, id: string, key: string) => apiPost<BusinessCase>(`/v1/ruxstar/businesses/${id}/restore`, undefined, token, keyed(key)),
  businessTeam: (token: string, id: string) => apiGet<Team>(`/v1/ruxstar/businesses/${id}/team`, token),
  /** The person and the owner both see the reason. */
  removeFromTeam: (token: string, id: string, memberId: string, reason: string, key: string) =>
    apiPost<{ done: true }>(`/v1/ruxstar/businesses/${id}/team/${memberId}/remove`, { reason }, token, keyed(key)),

  events: (token: string, filter: EventFilter, cursor?: string) =>
    apiGetPage<VendorEvent>('/v1/ruxstar/events', token, { ...filter, q: filter.q?.trim() || undefined, cursor }),
  getEvent: (token: string, id: string) => apiGet<VendorEvent>(`/v1/ruxstar/events/${id}`, token),
  /** Cancels it for good: every booking is refunded in full, and the organiser and every ticket holder see the reason. */
  takeDownEvent: (token: string, id: string, reason: string, key: string) =>
    apiPost<VendorEvent>(`/v1/ruxstar/events/${id}/take-down`, { reason }, token, keyed(key)),

  courses: (token: string, filter: CourseFilter, cursor?: string) =>
    apiGetPage<VendorCourse>('/v1/ruxstar/coaching/courses', token, { ...filter, q: filter.q?.trim() || undefined, cursor }),
  getCourse: (token: string, id: string) => apiGet<VendorCourse>(`/v1/ruxstar/coaching/courses/${id}`, token),
  /** Classes that have started, newest first. */
  classes: (token: string, id: string, cursor?: string) => apiGetPage<ConsoleClass>(`/v1/ruxstar/coaching/courses/${id}/classes`, token, { cursor }),
  /** Cancels its live batches and refunds every enrolment not yet paid out to the institute. */
  takeDownCourse: (token: string, id: string, reason: string, key: string) =>
    apiPost<VendorCourse>(`/v1/ruxstar/coaching/courses/${id}/take-down`, { reason }, token, keyed(key)),

  grounds: (token: string, filter: ConsoleGroundFilter, cursor?: string) =>
    apiGetPage<ConsoleGround>('/v1/ruxstar/turf/grounds', token, { ...filter, q: filter.q?.trim() || undefined, cursor }),
  getGround: (token: string, id: string) => apiGet<ConsoleGroundDetail>(`/v1/ruxstar/turf/grounds/${id}`, token),
  /** Seven days from `from` (YYYY-MM-DD). */
  occupancy: (token: string, id: string, from: string) => apiGet<Occupancy>(`/v1/ruxstar/turf/grounds/${id}/occupancy`, token, { from }),
  /** Cancels every date still to come with a full refund; the owner and each customer see the reason. */
  takeDownGround: (token: string, id: string, reason: string, key: string) =>
    apiPost<{ ground: VendorGround; refunded: number }>(`/v1/ruxstar/turf/grounds/${id}/take-down`, { reason }, token, keyed(key)),
  /** Inactive ones too, in order. */
  sports: (token: string) => apiGetPage<ConsoleSport>('/v1/ruxstar/turf/sports', token).then((p) => p.items),
  addSport: (token: string, body: { key: string; name: string; order?: number }, key: string) =>
    apiPost<ConsoleSport>('/v1/ruxstar/turf/sports', { ...body }, token, keyed(key)),
  /** An inactive sport stays on the courts that have it but can't be picked. */
  updateSport: (token: string, sportKey: string, patch: { name?: string; active?: boolean; order?: number }) =>
    apiPatch<ConsoleSport>(`/v1/ruxstar/turf/sports/${sportKey}`, { ...patch }, token),

  /** Newest first. `from` is inclusive and `to` exclusive. */
  /** The same entries as a CSV file, up to 5,000. */
  auditCsv: (token: string, filter: AuditFilter) => apiGetText('/v1/ruxstar/audit/export', token, { ...filter }, { timeoutMs: 60_000 }),
  audit: (token: string, filter: AuditFilter, cursor?: string) => apiGetPage<AuditEntry>('/v1/ruxstar/audit', token, { ...filter, cursor }),
};
