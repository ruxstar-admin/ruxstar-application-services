import type { InvoiceRef } from './invoice';
import type { Rating } from './review';

/** The modules a business can be opened in. Each business is in exactly one. */
export type BusinessModule = 'pod' | 'events' | 'coaching' | 'stays' | 'turf' | 'shop' | 'gigs' | 'salon' | 'clinic' | 'halls' | 'gym' | 'grocery';

/** Each type belongs to one module; the catalog lists them. */
export type BusinessType =
  | 'print_shop'
  | 'concert'
  | 'sports_event'
  | 'meetup'
  | 'coaching'
  | 'pg'
  | 'hostel'
  | 'coliving'
  | 'turf'
  | 'sports_complex'
  | 'court'
  | 'clothing'
  | 'electronics'
  | 'grocery'
  | 'gifts'
  | 'bakery'
  | 'general_store'
  | 'freelancer'
  | 'salon'
  | 'spa'
  | 'barber'
  | 'beauty_parlour'
  | 'clinic'
  | 'dental'
  | 'hospital'
  | 'diagnostic'
  | 'function_hall'
  | 'banquet_hall'
  | 'convention_centre'
  | 'party_hall'
  | 'gym'
  | 'fitness_studio'
  | 'supermarket'
  | 'kirana'
  | 'fruits_vegetables'
  | 'dairy';

export type PodProduct =
  | 'tshirts'
  | 'hoodies'
  | 'jerseys'
  | 'business_cards'
  | 'posters'
  | 'flex_banners'
  | 'stickers'
  | 'invitations'
  | 'photo_prints'
  | 'documents';

/** As in the v1 picker: state and city always, the rest when given. */
export interface BusinessLocation {
  state: string;
  city: string;
  doorNo: string | null;
  building: string | null;
  street: string | null;
  area: string | null;
  pincode: string | null;
  /** From "Use current location". */
  point: { lat: number; lng: number } | null;
}

export interface Gstin {
  number: string;
  legalName: string | null;
  status: string | null;
}

export interface BusinessPhoto {
  id: string;
  url: string;
  width: number;
  height: number;
}

/** An extra charge per unit (per page for documents) for one option value, such as size XXL. Paise. */
export interface PodExtra {
  option: string;
  value: string;
  price: number;
}

/** From `from` units (pages for documents) the unit price becomes `unitPrice` paise. */
export interface PodTier {
  from: number;
  unitPrice: number;
}

/** One product's prices, in paise. `per_unit` uses `basePrice`; documents (`per_page`) use `bw` and `color`. */
export interface PodOffered {
  option: string;
  values: string[];
}

export interface PodPrice {
  product: PodProduct;
  model: 'per_unit' | 'per_page';
  minQuantity: number;
  turnaroundDays: number | null;
  basePrice: number | null;
  bw: number | null;
  color: number | null;
  extras: PodExtra[];
  /** What customers can choose, by option, once the shop has set it. */
  offered?: PodOffered[];
  tiers: PodTier[];
  /** Packed weight of one unit (or page), in grams. */
  unitGrams?: number | null;
}

export interface PodSetup {
  products: PodProduct[];
  serveAll: boolean;
  /** Lower case. */
  cities: string[];
  turnaroundDays: number;
  /** Paise. */
  minOrder: number;
  notes: string | null;
  prices: PodPrice[];
  /** Chosen products still without a price. */
  unpriced: PodProduct[];
  /** What the customer pays for delivery; all 0 is free. */
  deliveryFee: DeliveryFee;
  /** Customers can collect from the shop, and see its street address. */
  pickup?: boolean;
  /** Its own people deliver. Off: only Ruxstar partners, in Ruxstar's delivery areas. */
  ownDelivery?: boolean;
}

/** Paise: `base` covers the first `includedKm`, then `perKm` for each km after. */
export interface DeliveryFee {
  base: number;
  includedKm: number;
  perKm: number;
}

/** What is still needed before a draft can be published. Products, area and pricing are print on demand only; a GSTIN when Ruxstar asks for one in the category. */
export type BusinessMissing = 'photo' | 'phone' | 'location' | 'products' | 'area' | 'pricing' | 'gstin';

/** GET /v1/vendor/businesses/{id} */
export interface Business {
  id: string;
  module: BusinessModule;
  type: BusinessType;
  name: string;
  description: string | null;
  phone: string | null;
  location: BusinessLocation | null;
  gstin: Gstin | null;
  /** The first is the cover. */
  photos: BusinessPhoto[];
  /** Print on demand only. */
  pod: PodSetup | null;
  status: 'draft' | 'live';
  /** A live business takes orders and bookings only while open. */
  open: boolean;
  /** False while the Ruxstar team has paused this module. */
  moduleLive: boolean;
  missing: BusinessMissing[];
  /** Everything it needs to be published, in the order to set it up. */
  setup: { item: BusinessMissing; done: boolean }[];
  /** Set while the Ruxstar team has the business on hold. */
  suspension: { reason: string; at: string } | null;
  rating: Rating;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** What the vendor types; empty parts are sent as null. */
export interface LocationInput {
  state: string;
  city: string;
  doorNo?: string | null;
  building?: string | null;
  street?: string | null;
  area?: string | null;
  pincode?: string | null;
  point?: { lat: number; lng: number } | null;
}

/** POST /v1/vendor/businesses: category (module), type and profile. */
export interface NewBusiness {
  module: BusinessModule;
  type: BusinessType;
  name: string;
  phone: string;
  location: LocationInput;
  description?: string | null;
}

/** Send only what changes; null clears an optional field. */
export interface BusinessUpdate {
  name?: string;
  description?: string | null;
  phone?: string | null;
  location?: LocationInput | null;
  gstin?: string | null;
}

export interface PodPriceInput {
  product: PodProduct;
  minQuantity?: number;
  turnaroundDays?: number | null;
  basePrice?: number | null;
  bw?: number | null;
  color?: number | null;
  extras?: PodExtra[];
  offered?: PodOffered[];
  tiers?: PodTier[];
  unitGrams?: number | null;
}

/** PATCH /v1/vendor/businesses/{id}/pod. `prices` replaces the prices of the products it names. */
export interface PodSetupUpdate {
  products?: PodProduct[];
  serveAll?: boolean;
  cities?: string[];
  turnaroundDays?: number;
  minOrder?: number;
  notes?: string | null;
  prices?: PodPriceInput[];
  deliveryFee?: DeliveryFee;
  pickup?: boolean;
  ownDelivery?: boolean;
}

export interface BusinessTypeInfo {
  id: BusinessType;
  label: string;
  description: string;
  examples: string;
  namePlaceholder: string;
  detailHint: string;
}

export interface PodProductInfo {
  id: PodProduct;
  /** The heading it goes under, such as "Merchandise". */
  group?: string;
  label: string;
  description: string;
  pricing: 'per_unit' | 'per_page';
  minQuantity: number;
  /** The values a vendor can charge extra for, by option. */
  options: {
    option: string;
    values: string[];
    /** Values customers see only once the shop offers them. */
    optIn?: string[];
  }[];
}

/** GET /v1/vendor/catalog: the lists the Add a business and setup screens choose from. */
export interface BusinessCatalog {
  categories: {
    module: BusinessModule;
    label: string;
    description: string;
    /** For whoever is asking: switched on, or switched off but they are one of its testers or Ruxstar staff. */
    live: boolean;
    /** Switched off for everyone else: open only because whoever is asking is a tester or Ruxstar staff. */
    beta: boolean;
    /** Whether new businesses can be created in it. */
    signupsOpen: boolean;
    /** Publishing needs a verified GSTIN. */
    gstinRequired: boolean;
    types: BusinessTypeInfo[];
  }[];
  states: { name: string; cities: string[] }[];
  podProducts: PodProductInfo[];
  limits: {
    businesses: number;
    photos: number;
    description: number;
    cities: number;
    turnaroundDays: number;
    tiers: number;
    /** Paise: the most a shop can charge to deliver. */
    deliveryFee: { base: number; perKm: number };
  };
}

export interface PayoutMethod {
  kind: 'bank' | 'upi';
  /** For example "YES BANK ••1191" or "asha@upi". */
  label: string;
  /** The name the bank has for the account. */
  holderName: string | null;
  ifsc: string | null;
  verifiedAt: string;
}

export type PayoutMethodInput = { kind: 'bank'; accountNumber: string; ifsc: string } | { kind: 'upi'; vpa: string };

export interface Payout {
  id: string;
  /** Paise taken from the balance; the bank gets `amount - fee`. */
  amount: number;
  fee: number;
  status: 'pending' | 'paid' | 'failed';
  to: string;
  utr: string | null;
  paidAt: string | null;
  /** Why it failed, for the vendor; the amount is back in their balance. */
  failure: string | null;
  createdAt: string;
}

/** GET /v1/vendor/payments. Amounts are paise. */
export interface Payments {
  balance: { available: number; pending: number; paidOut: number };
  /** Delivered orders whose share is still on hold, soonest first. `held` waits for Ruxstar to settle a problem. */
  upcoming: { orderId: string; orderNo: number; amount: number; availableAt: string; held: boolean }[];
  /** The least that can be withdrawn and the fee taken from each withdrawal, both set by Ruxstar. */
  withdrawal: { minimum: number; fee: number };
  payoutMethod: PayoutMethod | null;
  payouts: Payout[];
}

/**
 * GET /v1/vendor/payments/statement, newest first. `paid` is an order's share arriving as pending, `available` its hold
 * ending (the same money moving, not more), `refund` money going back out of the share, `withdrawal` money withdrawn and
 * `returned` a failed withdrawal coming back. Paise; negative for refunds and withdrawals.
 */
/** GET /v1/vendor/payments/orders: what one order earned, after refunds and delivery pay. */
export interface OrderEarning {
  id: string;
  module: StatementLine['module'];
  order: NonNullable<StatementLine['order']>;
  net: number;
  /** `available` was added to the balance, withdrawn since or not. */
  state: 'pending' | 'available' | 'refunded';
  /** Its latest change. */
  at: string;
  /** Oldest first. */
  lines: StatementLine[];
}

export interface StatementLine {
  id: string;
  /** `delivery` is a Ruxstar partner's pay for taking the order, out of the share. */
  kind: 'paid' | 'available' | 'refund' | 'delivery' | 'withdrawal' | 'returned';
  amount: number;
  at: string;
  module: 'pod' | 'events' | 'coaching' | 'stays' | 'turf' | 'shop' | 'gigs' | 'salon' | 'clinic' | 'halls' | 'gym' | 'grocery' | 'delivery' | 'ledger';
  /** Set on order lines. `customer` is the name it was delivered to; `total` what they paid. */
  order: {
    id: string;
    orderNo: number;
    business: { id: string; name: string } | null;
    /** The event or course it was for. Only on events and coaching. */
    listingId?: string | null;
    label: string;
    customer: string;
    total: number;
    paymentId: string | null;
    paidAt: string | null;
  } | null;
  /** Set on refund lines. */
  refund: { id: string; reason: string | null; by: 'customer' | 'vendor' | 'staff' | 'system' } | null;
  /** Set on withdrawal lines. */
  payout: { id: string; to: string; fee: number; status: Payout['status']; utr: string | null } | null;
  /** The GST invoice on a paid line, the credit note on a refund line, once issued. */
  invoice?: InvoiceRef | null;
}
