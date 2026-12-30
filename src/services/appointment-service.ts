import { apiDelete, apiGet, apiGetPage, apiPatch, apiPost, apiPostBytes, apiPut, type WriteOptions } from '@/lib/api-client';
import type {
  ApptBoard,
  ApptBookBody,
  ApptCategory,
  ApptModule,
  ApptOffers,
  ApptOffersBody,
  ApptRules,
  Appointment,
  ConsolePlace,
  ConsolePlaceDetail,
  ConsolePlaceFilter,
  DayTimes,
  DeskAppointment,
  DeskPlace,
  DeskQueue,
  DeskToken,
  MyToken,
  PlaceQueue,
  QueueRules,
  TokenAction,
  WalkInInput,
  PlaceCard,
  PlaceDetail,
  PlaceFilters,
  PlaceInput,
  PlacedAppointment,
  ServiceInput,
  StaffInput,
  VendorPlace,
} from '@/types/appointments';
import type { DeskBookingsView, MyBookingsView } from '@/types/turf';

const id = (value: string) => encodeURIComponent(value);
const UPLOAD_TIMEOUT_MS = 3 * 60_000;

/** `/v1/{module}`: salons or clinics, free times for the services picked, booking and paying, and the customer's appointments. */
export const appointmentsOf = (module: ApptModule) => {
  const base = `/v1/${module}`;
  return {
    rules: (token: string) => apiGet<ApptRules>(`${base}/rules`, token),
    categories: (token: string) => apiGetPage<ApptCategory>(`${base}/categories`, token).then((p) => p.items),
    list: (token: string, filters: PlaceFilters, cursor?: string) => apiGetPage<PlaceCard>(base, token, { ...filters, cursor }),
    get: (token: string, placeId: string) => apiGet<PlaceDetail>(`${base}/${id(placeId)}`, token),
    /** Start times for `serviceIds` back to back, with who is free at each; with `staffId`, just their times. */
    times: (token: string, placeId: string, date: string, serviceIds: readonly string[], staffId?: string) =>
      apiGet<DayTimes>(`${base}/${id(placeId)}/times`, token, { date, services: serviceIds.join(','), staffId }),
    /** Coupons for the services; with `code`, that code is checked too. */
    offers: (token: string, placeId: string, body: ApptOffersBody) => apiPost<ApptOffers>(`${base}/${id(placeId)}/offers`, { ...body }, token),
    /** Holds the time for the checkout. Someone else holding or booking it comes back as a conflict. */
    book: (token: string, placeId: string, body: ApptBookBody, options: WriteOptions) =>
      apiPost<PlacedAppointment>(`${base}/${id(placeId)}/book`, { ...body }, token, options),
    bookings: (token: string, view: MyBookingsView, cursor?: string) => apiGetPage<Appointment>(`${base}/orders`, token, { view, cursor }),
    /** While it waits for payment, the API asks Cashfree whether it was paid. */
    booking: (token: string, bookingId: string) => apiGet<Appointment>(`${base}/orders/${id(bookingId)}`, token),
    pay: (token: string, bookingId: string, returnTo: string) => apiPost<{ checkoutUrl: string }>(`${base}/orders/${id(bookingId)}/pay`, { returnTo }, token),
    cancel: (token: string, bookingId: string, options: WriteOptions) => apiPost<Appointment>(`${base}/orders/${id(bookingId)}/cancel`, {}, token, options),
    /** Start times it can move to on a day: the same person and services. */
    moveTimes: (token: string, bookingId: string, date: string) => apiGet<DayTimes>(`${base}/orders/${id(bookingId)}/times`, token, { date }),
    /** The one change of time. A time someone else has is a conflict, and nothing changes. */
    move: (token: string, bookingId: string, startAt: string, options: WriteOptions) =>
      apiPost<Appointment>(`${base}/orders/${id(bookingId)}/move`, { startAt }, token, options),
    /** Today's queues: numbers only. */
    queue: (token: string, placeId: string) => apiGet<PlaceQueue>(`${base}/${id(placeId)}/queue`, token),
    tokens: (token: string) => apiGetPage<MyToken>(`${base}/tokens`, token).then((p) => p.items),
    takeToken: (token: string, placeId: string, staffId: string, options: WriteOptions) =>
      apiPost<MyToken>(`${base}/${id(placeId)}/tokens`, { staffId }, token, options),
    cancelToken: (token: string, tokenId: string, options: WriteOptions) => apiPost<MyToken>(`${base}/tokens/${id(tokenId)}/cancel`, {}, token, options),
  };
};

/** `/v1/vendor/{module}`: the owner's salons or clinics, with their photos, stylists or doctors, and services. Writes return the whole place. */
export const vendorAppointmentsOf = (module: ApptModule) => {
  const base = `/v1/vendor/${module}`;
  return {
    list: (token: string, businessId: string) => apiGetPage<VendorPlace>(`${base}/businesses/${id(businessId)}/places`, token),
    create: (token: string, businessId: string, body: PlaceInput, options: WriteOptions) =>
      apiPost<VendorPlace>(`${base}/businesses/${id(businessId)}/places`, { ...body }, token, options),
    get: (token: string, placeId: string) => apiGet<VendorPlace>(`${base}/places/${id(placeId)}`, token),
    update: (token: string, placeId: string, changes: Partial<PlaceInput>) => apiPatch<VendorPlace>(`${base}/places/${id(placeId)}`, { ...changes }, token),
    /** Drafts that never had bookings. */
    remove: (token: string, placeId: string) => apiDelete<{ done: true }>(`${base}/places/${id(placeId)}`, token),
    addPhoto: (token: string, placeId: string, jpeg: Uint8Array<ArrayBuffer>) =>
      apiPostBytes<VendorPlace>(`${base}/places/${id(placeId)}/photos`, { data: jpeg, type: 'image/jpeg' }, token, { timeoutMs: UPLOAD_TIMEOUT_MS }),
    removePhoto: (token: string, placeId: string, photoId: string) => apiDelete<VendorPlace>(`${base}/places/${id(placeId)}/photos/${id(photoId)}`, token),
    /** Refused with every missing item listed at once. */
    publish: (token: string, placeId: string, options: WriteOptions) => apiPost<VendorPlace>(`${base}/places/${id(placeId)}/publish`, undefined, token, options),
    addStaff: (token: string, placeId: string, body: StaffInput, options: WriteOptions) =>
      apiPost<VendorPlace>(`${base}/places/${id(placeId)}/staff`, { ...body }, token, options),
    updateStaff: (token: string, staffId: string, changes: Partial<StaffInput>) => apiPatch<VendorPlace>(`${base}/staff/${id(staffId)}`, { ...changes }, token),
    /** Only with no appointments to come. */
    removeStaff: (token: string, staffId: string) => apiDelete<VendorPlace>(`${base}/staff/${id(staffId)}`, token),
    addService: (token: string, placeId: string, body: ServiceInput, options: WriteOptions) =>
      apiPost<VendorPlace>(`${base}/places/${id(placeId)}/services`, { ...body }, token, options),
    updateService: (token: string, serviceId: string, changes: Partial<ServiceInput>) => apiPatch<VendorPlace>(`${base}/services/${id(serviceId)}`, { ...changes }, token),
    removeService: (token: string, serviceId: string) => apiDelete<VendorPlace>(`${base}/services/${id(serviceId)}`, token),
  };
};

/** `/v1/{module}/desk`: the day's board, appointments, arrivals and blocked time, for the owner and their team. */
export const appointmentDeskOf = (module: ApptModule) => {
  const base = `/v1/${module}/desk`;
  return {
    places: (token: string) => apiGetPage<DeskPlace>(`${base}/places`, token).then((p) => p.items),
    board: (token: string, placeId: string, date: string) => apiGet<ApptBoard>(`${base}/places/${id(placeId)}/board`, token, { date }),
    bookings: (token: string, placeId: string, view: DeskBookingsView, cursor?: string) =>
      apiGetPage<DeskAppointment>(`${base}/places/${id(placeId)}/bookings`, token, { view, cursor }),
    booking: (token: string, bookingId: string) => apiGet<DeskAppointment>(`${base}/orders/${id(bookingId)}`, token),
    /** Always a full refund; the customer sees the reason. */
    cancel: (token: string, bookingId: string, reason: string, options: WriteOptions) =>
      apiPost<DeskAppointment>(`${base}/orders/${id(bookingId)}/cancel`, { reason }, token, options),
    arrival: (token: string, bookingId: string, status: 'arrived' | 'no_show', options: WriteOptions) =>
      apiPost<DeskAppointment>(`${base}/orders/${id(bookingId)}/arrival`, { status }, token, options),
    /** All or none: time already booked, held or blocked stops the lot. */
    block: (token: string, body: { staffId: string; startAt: string; endAt: string; note?: string }, options: WriteOptions) =>
      apiPost<{ done: number }>(`${base}/time/block`, { ...body }, token, options),
    unblock: (token: string, body: { staffId: string; startAt: string; endAt: string }, options: WriteOptions) =>
      apiPost<{ done: number }>(`${base}/time/unblock`, { ...body }, token, options),
    queue: (token: string, placeId: string) => apiGet<DeskQueue>(`${base}/places/${id(placeId)}/queue`, token),
    setQueue: (token: string, placeId: string, rules: QueueRules, options: WriteOptions) =>
      apiPut<DeskQueue>(`${base}/places/${id(placeId)}/queue`, token, { ...rules }, options),
    walkIn: (token: string, body: WalkInInput, options: WriteOptions) => apiPost<DeskToken>(`${base}/queue/walk-in`, { ...body }, token, options),
    /** `current` is the called token on screen, so two people pressing Next move the queue once. */
    next: (token: string, body: { staffId: string; current: string | null }, options: WriteOptions) =>
      apiPost<DeskQueue>(`${base}/queue/next`, { ...body }, token, options),
    pause: (token: string, body: { staffId: string; paused: string | null }, options: WriteOptions) =>
      apiPut<DeskQueue>(`${base}/queue/pause`, token, { ...body }, options),
    tokenAction: (token: string, tokenId: string, action: TokenAction, options: WriteOptions) =>
      apiPost<DeskQueue>(`${base}/tokens/${id(tokenId)}`, { action }, token, options),
  };
};

/** `/v1/ruxstar/{module}/places`: every salon or clinic for the console, and taking one down. */
export const consoleAppointmentsOf = (module: ApptModule) => {
  const base = `/v1/ruxstar/${module}/places`;
  return {
    places: (token: string, filter: ConsolePlaceFilter, cursor?: string) =>
      apiGetPage<ConsolePlace>(base, token, { ...filter, q: filter.q?.trim() || undefined, cursor }),
    place: (token: string, placeId: string) => apiGet<ConsolePlaceDetail>(`${base}/${id(placeId)}`, token),
    /** Every appointment still to come is cancelled and refunded in full. */
    takeDown: (token: string, placeId: string, reason: string, options: WriteOptions) =>
      apiPost<{ place: VendorPlace; refunded: number }>(`${base}/${id(placeId)}/take-down`, { reason }, token, options),
  };
};
