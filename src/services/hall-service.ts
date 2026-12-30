import { apiDelete, apiGet, apiGetPage, apiPatch, apiPost, apiPostBytes, type WriteOptions } from '@/lib/api-client';
import type {
  AcceptVisitInput,
  AddOnInput,
  ConsoleDeposit,
  ConsoleVenue,
  ConsoleVenueDetail,
  ConsoleVenueFilter,
  DeskCalendar,
  DeskHallBooking,
  DeskVenue,
  DepositsView,
  HallBookBody,
  HallBooking,
  HallCalendar,
  HallInput,
  HallOffers,
  HallOffersBody,
  HallSession,
  HallsRules,
  HallVisit,
  MyVisitsView,
  PackageInput,
  PlacedHallBooking,
  VendorVenue,
  VenueCard,
  VenueDetail,
  VenueFilters,
  VenueSetupInput,
  VisitInput,
  VisitsView,
} from '@/types/halls';
import type { DeskBookingsView, MyBookingsView } from '@/types/turf';

const id = (value: string) => encodeURIComponent(value);
const UPLOAD_TIMEOUT_MS = 3 * 60_000;
const BASE = '/v1/halls';

/** `/v1/halls`: venues and their halls' calendars, booking and paying, the customer's bookings and site visits. */
export const HallsService = {
  rules: (token: string) => apiGet<HallsRules>(`${BASE}/rules`, token),
  list: (token: string, { parking, ac, catering, ...filters }: VenueFilters, cursor?: string) =>
    apiGetPage<VenueCard>(BASE, token, { ...filters, parking: parking ? 'true' : undefined, ac: ac ? 'true' : undefined, catering: catering ? 'true' : undefined, cursor }),
  get: (token: string, venueId: string) => apiGet<VenueDetail>(`${BASE}/${id(venueId)}`, token),
  /** Every day of `month` with each session's price and whether it's free. */
  calendar: (token: string, hallId: string, month: string) => apiGet<HallCalendar>(`${BASE}/halls/${id(hallId)}/calendar`, token, { month }),
  /** Coupons for the pick; with `code`, that code is checked too. */
  offers: (token: string, hallId: string, body: HallOffersBody) => apiPost<HallOffers>(`${BASE}/halls/${id(hallId)}/offers`, { ...body }, token),
  /** Holds the date for the checkout of the advance. Someone else holding or booking it comes back as a conflict. */
  book: (token: string, hallId: string, body: HallBookBody, options: WriteOptions) =>
    apiPost<PlacedHallBooking>(`${BASE}/halls/${id(hallId)}/book`, { ...body }, token, options),
  bookings: (token: string, view: MyBookingsView, cursor?: string) => apiGetPage<HallBooking>(`${BASE}/orders`, token, { view, cursor }),
  /** While it waits for payment, the API asks Cashfree whether it was paid. */
  booking: (token: string, bookingId: string) => apiGet<HallBooking>(`${BASE}/orders/${id(bookingId)}`, token),
  /** A fresh checkout link for the advance, while the booking waits for it. */
  pay: (token: string, bookingId: string, returnTo: string) => apiPost<{ checkoutUrl: string }>(`${BASE}/orders/${id(bookingId)}/pay`, { returnTo }, token),
  /** A checkout link for the balance, any time before the event. */
  payBalance: (token: string, bookingId: string, returnTo: string, options: WriteOptions) =>
    apiPost<{ checkoutUrl: string }>(`${BASE}/orders/${id(bookingId)}/pay-balance`, { returnTo }, token, options),
  /** Paid, refunded by the booking's refund rule (`refundIfCancelled`). */
  cancel: (token: string, bookingId: string, options: WriteOptions) => apiPost<HallBooking>(`${BASE}/orders/${id(bookingId)}/cancel`, {}, token, options),
  visits: (token: string, view: MyVisitsView, cursor?: string) => apiGetPage<HallVisit>(`${BASE}/visits`, token, { view, cursor }),
  requestVisit: (token: string, venueId: string, body: VisitInput, options: WriteOptions) =>
    apiPost<HallVisit>(`${BASE}/${id(venueId)}/visits`, { ...body }, token, options),
  cancelVisit: (token: string, visitId: string, options: WriteOptions) => apiPost<HallVisit>(`${BASE}/visits/${id(visitId)}/cancel`, undefined, token, options),
};

/** `/v1/vendor/halls`: the owner's venues with their photos, halls, packages and add-ons. Writes return the whole venue. */
export const VendorHallsService = {
  list: (token: string, businessId: string) => apiGetPage<VendorVenue>(`/v1/vendor/halls/businesses/${id(businessId)}/venues`, token),
  create: (token: string, businessId: string, body: VenueSetupInput, options: WriteOptions) =>
    apiPost<VendorVenue>(`/v1/vendor/halls/businesses/${id(businessId)}/venues`, { ...body }, token, options),
  get: (token: string, venueId: string) => apiGet<VendorVenue>(`/v1/vendor/halls/venues/${id(venueId)}`, token),
  update: (token: string, venueId: string, changes: Partial<VenueSetupInput>) => apiPatch<VendorVenue>(`/v1/vendor/halls/venues/${id(venueId)}`, { ...changes }, token),
  /** Drafts that never had bookings. */
  remove: (token: string, venueId: string) => apiDelete<{ done: true }>(`/v1/vendor/halls/venues/${id(venueId)}`, token),
  addPhoto: (token: string, venueId: string, jpeg: Uint8Array<ArrayBuffer>) =>
    apiPostBytes<VendorVenue>(`/v1/vendor/halls/venues/${id(venueId)}/photos`, { data: jpeg, type: 'image/jpeg' }, token, { timeoutMs: UPLOAD_TIMEOUT_MS }),
  removePhoto: (token: string, venueId: string, photoId: string) => apiDelete<VendorVenue>(`/v1/vendor/halls/venues/${id(venueId)}/photos/${id(photoId)}`, token),
  /** Refused with every missing item listed at once. */
  publish: (token: string, venueId: string, options: WriteOptions) => apiPost<VendorVenue>(`/v1/vendor/halls/venues/${id(venueId)}/publish`, undefined, token, options),
  addHall: (token: string, venueId: string, body: HallInput, options: WriteOptions) =>
    apiPost<VendorVenue>(`/v1/vendor/halls/venues/${id(venueId)}/halls`, { ...body }, token, options),
  updateHall: (token: string, hallId: string, changes: Partial<HallInput>) => apiPatch<VendorVenue>(`/v1/vendor/halls/halls/${id(hallId)}`, { ...changes }, token),
  /** Only with no bookings to come. */
  removeHall: (token: string, hallId: string) => apiDelete<VendorVenue>(`/v1/vendor/halls/halls/${id(hallId)}`, token),
  addHallPhoto: (token: string, hallId: string, jpeg: Uint8Array<ArrayBuffer>) =>
    apiPostBytes<VendorVenue>(`/v1/vendor/halls/halls/${id(hallId)}/photos`, { data: jpeg, type: 'image/jpeg' }, token, { timeoutMs: UPLOAD_TIMEOUT_MS }),
  removeHallPhoto: (token: string, hallId: string, photoId: string) => apiDelete<VendorVenue>(`/v1/vendor/halls/halls/${id(hallId)}/photos/${id(photoId)}`, token),
  addPackage: (token: string, venueId: string, body: PackageInput, options: WriteOptions) =>
    apiPost<VendorVenue>(`/v1/vendor/halls/venues/${id(venueId)}/packages`, { ...body }, token, options),
  updatePackage: (token: string, packageId: string, changes: Partial<PackageInput>) =>
    apiPatch<VendorVenue>(`/v1/vendor/halls/packages/${id(packageId)}`, { ...changes }, token),
  removePackage: (token: string, packageId: string) => apiDelete<VendorVenue>(`/v1/vendor/halls/packages/${id(packageId)}`, token),
  addAddOn: (token: string, venueId: string, body: AddOnInput, options: WriteOptions) =>
    apiPost<VendorVenue>(`/v1/vendor/halls/venues/${id(venueId)}/add-ons`, { ...body }, token, options),
  updateAddOn: (token: string, addOnId: string, changes: Partial<AddOnInput>) => apiPatch<VendorVenue>(`/v1/vendor/halls/add-ons/${id(addOnId)}`, { ...changes }, token),
  removeAddOn: (token: string, addOnId: string) => apiDelete<VendorVenue>(`/v1/vendor/halls/add-ons/${id(addOnId)}`, token),
};

/** `/v1/halls/desk`: the month calendar, bookings, blocked dates and site visits, for the owner and their team. */
export const HallDeskService = {
  venues: (token: string) => apiGetPage<DeskVenue>(`${BASE}/desk/venues`, token).then((p) => p.items),
  calendar: (token: string, venueId: string, month: string) => apiGet<DeskCalendar>(`${BASE}/desk/venues/${id(venueId)}/calendar`, token, { month }),
  /** Both halves a session takes, or none: a half already booked, held or blocked stops it. */
  block: (token: string, body: { hallId: string; date: string; session: HallSession; note?: string }, options: WriteOptions) =>
    apiPost<{ done: number }>(`${BASE}/desk/block`, { ...body }, token, options),
  unblock: (token: string, body: { hallId: string; date: string; session: HallSession }, options: WriteOptions) =>
    apiPost<{ done: number }>(`${BASE}/desk/unblock`, { ...body }, token, options),
  bookings: (token: string, venueId: string, view: DeskBookingsView, cursor?: string) =>
    apiGetPage<DeskHallBooking>(`${BASE}/desk/venues/${id(venueId)}/bookings`, token, { view, cursor }),
  booking: (token: string, bookingId: string) => apiGet<DeskHallBooking>(`${BASE}/desk/orders/${id(bookingId)}`, token),
  /** Always a full refund, platform fee included; the customer sees the reason. */
  cancel: (token: string, bookingId: string, reason: string, options: WriteOptions) =>
    apiPost<DeskHallBooking>(`${BASE}/desk/orders/${id(bookingId)}/cancel`, { reason }, token, options),
  /** The balance is overdue: the customer gets back what cancelling today would give them. */
  cancelUnpaid: (token: string, bookingId: string, reason: string | undefined, options: WriteOptions) =>
    apiPost<DeskHallBooking>(`${BASE}/desk/orders/${id(bookingId)}/cancel-unpaid`, reason ? { reason } : {}, token, options),
  /** Asks Ruxstar to keep part of the deposit for damage, within 48 hours of the event. */
  claimDeposit: (token: string, bookingId: string, body: { amount: number; reason: string }, options: WriteOptions) =>
    apiPost<DeskHallBooking>(`${BASE}/desk/orders/${id(bookingId)}/deposit-claim`, body, token, options),
  visits: (token: string, venueId: string, view: VisitsView, cursor?: string) =>
    apiGetPage<HallVisit>(`${BASE}/desk/venues/${id(venueId)}/visits`, token, { view, cursor }),
  /** At the time asked, or another one. */
  acceptVisit: (token: string, visitId: string, body: AcceptVisitInput, options: WriteOptions) =>
    apiPost<HallVisit>(`${BASE}/desk/visits/${id(visitId)}/accept`, { ...body }, token, options),
  declineVisit: (token: string, visitId: string, note: string, options: WriteOptions) =>
    apiPost<HallVisit>(`${BASE}/desk/visits/${id(visitId)}/decline`, { note }, token, options),
};

/** `/v1/ruxstar/halls/venues`: every venue for the console, and taking one down. */
export const ConsoleHallsService = {
  deposits: (token: string, view: DepositsView, cursor?: string) => apiGetPage<ConsoleDeposit>('/v1/ruxstar/halls/deposits', token, { view, cursor }),
  /** `keep` goes to the venue and the rest back to the customer. */
  decideDeposit: (token: string, bookingId: string, body: { keep: number; note: string }, options: WriteOptions) =>
    apiPost<ConsoleDeposit>(`/v1/ruxstar/halls/deposits/${id(bookingId)}/decide`, body, token, options),
  venues: (token: string, filter: ConsoleVenueFilter, cursor?: string) =>
    apiGetPage<ConsoleVenue>('/v1/ruxstar/halls/venues', token, { ...filter, q: filter.q?.trim() || undefined, cursor }),
  venue: (token: string, venueId: string) => apiGet<ConsoleVenueDetail>(`/v1/ruxstar/halls/venues/${id(venueId)}`, token),
  /** Every booking still to come is cancelled and refunded in full. */
  takeDown: (token: string, venueId: string, reason: string, options: WriteOptions) =>
    apiPost<{ venue: VendorVenue; refunded: number }>(`/v1/ruxstar/halls/venues/${id(venueId)}/take-down`, { reason }, token, options),
};
