import { apiDelete, apiGet, apiGetPage, apiPatch, apiPost, apiPostBytes, apiPut, type WriteOptions } from '@/lib/api-client';
import type { CouponCheck } from '@/types/coupon';
import type {
  Booking,
  BookTicketsBody,
  CheckInBody,
  CommunityEventCard,
  CommunityEventInput,
  DeskBooking,
  DeskEvent,
  DeskSales,
  EventAlert,
  EventCard,
  EventCollege,
  EventDetail,
  EventFilters,
  EventInput,
  EventInvite,
  EventRules,
  EventStaff,
  ExitResult,
  GateSetup,
  Guest,
  GuestsView,
  LiveGates,
  LookupTicket,
  MyTicketsView,
  MyWait,
  OfflineList,
  ScanEntry,
  ScanKind,
  ScanResult,
  StaffAccess,
  StaffChange,
  SyncResult,
  SyncScan,
  TicketOrder,
  VendorEvent,
} from '@/types/events';

const id = (value: string) => encodeURIComponent(value);
const UPLOAD_TIMEOUT_MS = 2 * 60_000;

/** `/v1/events`: what's on, tickets and the waitlist. */
export const EventsService = {
  rules: (token: string) => apiGet<EventRules>('/v1/events/rules', token),
  list: (token: string, filters: EventFilters, cursor?: string) => apiGetPage<EventCard>('/v1/events', token, { ...filters, cursor }),
  /** Colleges with something coming up, for the filter. */
  colleges: (token: string) => apiGet<EventCollege[]>('/v1/events/colleges', token),
  alerts: (token: string) => apiGet<EventAlert[]>('/v1/events/alerts', token),
  addAlert: (token: string, city: string) => apiPost<EventAlert>('/v1/events/alerts', { city }, token),
  removeAlert: (token: string, alertId: string) => apiDelete<unknown>(`/v1/events/alerts/${id(alertId)}`, token),
  get: (token: string, eventId: string) => apiGet<EventDetail>(`/v1/events/${id(eventId)}`, token),
  /** Coupons for `items` paise of tickets, before the platform fee; with `code`, that code is checked too. */
  offers: (token: string, eventId: string, items: number, code?: string) =>
    apiGet<CouponCheck>(`/v1/events/${id(eventId)}/offers`, token, { items, ...(code ? { code } : {}) }),
  /** Free tickets come back confirmed with no checkout link. */
  book: (token: string, eventId: string, body: BookTicketsBody, options: WriteOptions) =>
    apiPost<{ order: TicketOrder; checkoutUrl: string | null }>(`/v1/events/${id(eventId)}/tickets`, { ...body }, token, options),
  joinWaitlist: (token: string, eventId: string, tierId: string, quantity: number, options: WriteOptions) =>
    apiPost<MyWait>(`/v1/events/${id(eventId)}/waitlist`, { tierId, quantity }, token, options),
  leaveWaitlist: (token: string, waitId: string) => apiDelete<MyWait>(`/v1/events/waitlist/${id(waitId)}`, token),
  orders: (token: string, view: MyTicketsView, cursor?: string) => apiGetPage<TicketOrder>('/v1/events/orders', token, { view, cursor }),
  /** While it waits for payment, the API asks Cashfree whether it was paid. */
  order: (token: string, orderId: string) => apiGet<TicketOrder>(`/v1/events/orders/${id(orderId)}`, token),
  pay: (token: string, orderId: string, returnTo: string) => apiPost<{ checkoutUrl: string }>(`/v1/events/orders/${id(orderId)}/pay`, { returnTo }, token),
  cancel: (token: string, orderId: string, options: WriteOptions) => apiPost<TicketOrder>(`/v1/events/orders/${id(orderId)}/cancel`, undefined, token, options),
  /** They get the ticket in their own account; the buyer keeps it too, and only the buyer can cancel. */
  share: (token: string, orderId: string, ticketId: string, username: string) =>
    apiPost<TicketOrder>(`/v1/events/orders/${id(orderId)}/tickets/${id(ticketId)}/share`, { username }, token),
  unshare: (token: string, orderId: string, ticketId: string) => apiDelete<TicketOrder>(`/v1/events/orders/${id(orderId)}/tickets/${id(ticketId)}/share`, token),
};

/** `/v1/vendor`: an organiser's events and bookings. */
export const VendorEventsService = {
  list: (token: string, businessId: string) => apiGetPage<VendorEvent>(`/v1/vendor/businesses/${id(businessId)}/events`, token),
  create: (token: string, businessId: string, body: EventInput, options: WriteOptions) =>
    apiPost<VendorEvent>(`/v1/vendor/businesses/${id(businessId)}/events`, { ...body }, token, options),
  get: (token: string, eventId: string) => apiGet<VendorEvent>(`/v1/vendor/events/${id(eventId)}`, token),
  update: (token: string, eventId: string, changes: Partial<EventInput>) => apiPatch<VendorEvent>(`/v1/vendor/events/${id(eventId)}`, { ...changes }, token),
  setPhoto: (token: string, eventId: string, jpeg: Uint8Array<ArrayBuffer>) =>
    apiPostBytes<VendorEvent>(`/v1/vendor/events/${id(eventId)}/photo`, { data: jpeg, type: 'image/jpeg' }, token, { timeoutMs: UPLOAD_TIMEOUT_MS }),
  publish: (token: string, eventId: string, options: WriteOptions) => apiPost<VendorEvent>(`/v1/vendor/events/${id(eventId)}/publish`, undefined, token, options),
  cancel: (token: string, eventId: string, reason: string, options: WriteOptions) =>
    apiPost<VendorEvent>(`/v1/vendor/events/${id(eventId)}/cancel`, { reason }, token, options),
  remove: (token: string, eventId: string) => apiDelete<{ done: true }>(`/v1/vendor/events/${id(eventId)}`, token),
  bookings: (token: string, eventId: string, status: 'confirmed' | 'cancelled' | undefined, cursor?: string) =>
    apiGetPage<Booking>(`/v1/vendor/events/${id(eventId)}/bookings`, token, { status, cursor }),
};

const communityEvent = (communityId: string, eventId: string) => `/v1/social/communities/${id(communityId)}/events/${id(eventId)}`;

/**
 * `/v1/social/communities/:id/events`: a community's events, run by its admins and posters like an organiser's. The gate's
 * `/v1/events/desk` routes work for them too.
 */
export const CommunityEventsService = {
  /** Upcoming soonest first, then past ones. Drafts for its admins and posters; members-only ones for its members. */
  list: (token: string, communityId: string) => apiGetPage<CommunityEventCard>(`/v1/social/communities/${id(communityId)}/events`, token),
  create: (token: string, communityId: string, body: CommunityEventInput, options: WriteOptions) =>
    apiPost<VendorEvent>(`/v1/social/communities/${id(communityId)}/events`, { ...body }, token, options),
  get: (token: string, communityId: string, eventId: string) => apiGet<VendorEvent>(communityEvent(communityId, eventId), token),
  update: (token: string, communityId: string, eventId: string, changes: Partial<CommunityEventInput>) =>
    apiPatch<VendorEvent>(communityEvent(communityId, eventId), { ...changes }, token),
  setPhoto: (token: string, communityId: string, eventId: string, jpeg: Uint8Array<ArrayBuffer>) =>
    apiPostBytes<VendorEvent>(`${communityEvent(communityId, eventId)}/photo`, { data: jpeg, type: 'image/jpeg' }, token, { timeoutMs: UPLOAD_TIMEOUT_MS }),
  publish: (token: string, communityId: string, eventId: string, options: WriteOptions) =>
    apiPost<VendorEvent>(`${communityEvent(communityId, eventId)}/publish`, undefined, token, options),
  cancel: (token: string, communityId: string, eventId: string, reason: string, options: WriteOptions) =>
    apiPost<VendorEvent>(`${communityEvent(communityId, eventId)}/cancel`, { reason }, token, options),
  remove: (token: string, communityId: string, eventId: string) => apiDelete<{ done: true }>(communityEvent(communityId, eventId), token),
  attendees: (token: string, communityId: string, eventId: string, status: 'confirmed' | 'cancelled' | undefined, cursor?: string) =>
    apiGetPage<Booking>(`${communityEvent(communityId, eventId)}/attendees`, token, { status, cursor }),
  checkIn: (token: string, communityId: string, eventId: string, body: CheckInBody) =>
    apiPost<ScanResult>(`${communityEvent(communityId, eventId)}/checkin`, { ...body }, token),
};

/** Who runs an event from the organiser's screens: a business's owner, or a community's admins and posters. */
export type Organiser = { kind: 'business' } | { kind: 'community'; communityId: string };

/** The organiser's event routes, the same calls whoever runs it. */
export function organiserEvents(organiser: Organiser) {
  if (organiser.kind === 'business') {
    return {
      get: (token: string, eventId: string) => VendorEventsService.get(token, eventId),
      update: (token: string, eventId: string, changes: Partial<CommunityEventInput>) => VendorEventsService.update(token, eventId, changes),
      setPhoto: (token: string, eventId: string, jpeg: Uint8Array<ArrayBuffer>) => VendorEventsService.setPhoto(token, eventId, jpeg),
      publish: (token: string, eventId: string, options: WriteOptions) => VendorEventsService.publish(token, eventId, options),
      cancel: (token: string, eventId: string, reason: string, options: WriteOptions) => VendorEventsService.cancel(token, eventId, reason, options),
      remove: (token: string, eventId: string) => VendorEventsService.remove(token, eventId),
      bookings: (token: string, eventId: string, status: 'confirmed' | 'cancelled' | undefined, cursor?: string) =>
        VendorEventsService.bookings(token, eventId, status, cursor),
    };
  }
  const c = organiser.communityId;
  return {
    get: (token: string, eventId: string) => CommunityEventsService.get(token, c, eventId),
    update: (token: string, eventId: string, changes: Partial<CommunityEventInput>) => CommunityEventsService.update(token, c, eventId, changes),
    setPhoto: (token: string, eventId: string, jpeg: Uint8Array<ArrayBuffer>) => CommunityEventsService.setPhoto(token, c, eventId, jpeg),
    publish: (token: string, eventId: string, options: WriteOptions) => CommunityEventsService.publish(token, c, eventId, options),
    cancel: (token: string, eventId: string, reason: string, options: WriteOptions) => CommunityEventsService.cancel(token, c, eventId, reason, options),
    remove: (token: string, eventId: string) => CommunityEventsService.remove(token, c, eventId),
    bookings: (token: string, eventId: string, status: 'confirmed' | 'cancelled' | undefined, cursor?: string) =>
      CommunityEventsService.attendees(token, c, eventId, status, cursor),
  };
}

/** `/v1/events/desk`: checking people in, for the owner and the team. */
export const DeskService = {
  list: (token: string) => apiGetPage<DeskEvent>('/v1/events/desk', token),
  get: (token: string, eventId: string) => apiGet<DeskEvent>(`/v1/events/desk/${id(eventId)}`, token),
  scan: (token: string, eventId: string, qr: string, gateId: string | null) => apiPost<ScanResult>(`/v1/events/desk/${id(eventId)}/scan`, { qr, gateId }, token),
  scanOut: (token: string, eventId: string, qr: string, gateId: string | null) =>
    apiPost<ExitResult>(`/v1/events/desk/${id(eventId)}/scan-out`, { qr, gateId }, token),
  lookup: (token: string, eventId: string, q: string) => apiGetPage<LookupTicket>(`/v1/events/desk/${id(eventId)}/lookup`, token, { q }),
  checkIn: (token: string, eventId: string, ticketId: string, gateId: string | null) =>
    apiPost<ScanResult>(`/v1/events/desk/${id(eventId)}/tickets/${id(ticketId)}/check-in`, { gateId }, token),
  checkOut: (token: string, eventId: string, ticketId: string, gateId: string | null) =>
    apiPost<ExitResult>(`/v1/events/desk/${id(eventId)}/tickets/${id(ticketId)}/check-out`, { gateId }, token),
  offline: (token: string, eventId: string) => apiGet<OfflineList>(`/v1/events/desk/${id(eventId)}/offline`, token, undefined, { timeoutMs: 60_000 }),
  sync: (token: string, eventId: string, scans: SyncScan[]) => apiPost<SyncResult>(`/v1/events/desk/${id(eventId)}/sync`, { scans }, token),
  guests: (token: string, eventId: string, view: GuestsView, cursor?: string) =>
    apiGetPage<Guest>(`/v1/events/desk/${id(eventId)}/guests`, token, { view, cursor }),
};

const desk = (eventId: string) => `/v1/events/desk/${id(eventId)}`;

/** An event's own staff, its gates, live counts, sales and refunds. */
export const EventStaffService = {
  saveGates: (token: string, eventId: string, body: { gates: { id?: string; name: string }[]; exits: boolean; reentry: boolean }) =>
    apiPut<GateSetup>(`${desk(eventId)}/gate`, token, { ...body }),
  list: (token: string, eventId: string) => apiGet<EventStaff[]>(`${desk(eventId)}/staff`, token),
  add: (token: string, eventId: string, body: StaffAccess & { username: string }, options: WriteOptions) =>
    apiPost<EventStaff>(`${desk(eventId)}/staff`, { ...body }, token, options),
  change: (token: string, eventId: string, staffId: string, body: StaffAccess) => apiPatch<EventStaff>(`${desk(eventId)}/staff/${id(staffId)}`, { ...body }, token),
  remove: (token: string, eventId: string, staffId: string) => apiDelete<unknown>(`${desk(eventId)}/staff/${id(staffId)}`, token),
  history: (token: string, eventId: string) => apiGet<StaffChange[]>(`${desk(eventId)}/staff/history`, token),
  invites: (token: string) => apiGet<EventInvite[]>('/v1/events/desk/invites', token),
  answer: (token: string, inviteId: string, accept: boolean) =>
    apiPost<unknown>(`/v1/events/desk/invites/${id(inviteId)}/${accept ? 'accept' : 'decline'}`, undefined, token),
  duty: (token: string, eventId: string, on: boolean) => apiPost<unknown>(`${desk(eventId)}/duty`, { on }, token),
  leave: (token: string, eventId: string) => apiPost<unknown>(`${desk(eventId)}/leave`, undefined, token),
  live: (token: string, eventId: string) => apiGet<LiveGates>(`${desk(eventId)}/live`, token),
  scans: (token: string, eventId: string, filters: { kind?: ScanKind; gateId?: string }, cursor?: string) =>
    apiGetPage<ScanEntry>(`${desk(eventId)}/scans`, token, { ...filters, cursor }),
  sales: (token: string, eventId: string) => apiGet<DeskSales>(`${desk(eventId)}/sales`, token),
  /** `q`: a booking number, a ticket's six letters or a phone number. */
  bookings: (token: string, eventId: string, q: string | undefined, cursor?: string) => apiGetPage<DeskBooking>(`${desk(eventId)}/bookings`, token, { q, cursor }),
  /** Always the full amount. */
  refund: (token: string, eventId: string, orderId: string, reason: string, options: WriteOptions) =>
    apiPost<unknown>(`${desk(eventId)}/bookings/${id(orderId)}/refund`, { reason }, token, options),
};
