import type { PodProduct } from './business';
import type { AppliedCoupon, CouponOffer } from './coupon';
import type { InvoiceRef } from './invoice';
import type { TeamPermission } from './team';

/** POST /v1/pod/files: a file the customer uploaded to print. */
export interface PrintFile {
  id: string;
  name: string;
  contentType: 'application/pdf' | 'image/jpeg' | 'image/png';
  bytes: number;
  /** PDF pages to print; 1 for a photo. */
  pages: number;
  /** On an order, when only some of the PDF's pages were chosen, like "1-3, 5". */
  pageRange?: string;
  /** A password-protected PDF: pages can't be chosen, so all of them print. */
  locked?: boolean;
  /** Pages of the file as it opens to print in colour; the rest are black and white. Left out: the order's colour. */
  colourPages?: string;
  /** Set on a book's outer cover. */
  cover?: {
    colour: 'bw' | 'color';
    binding: string;
    doubleSided: boolean;
    first: 'pdf' | 'insert' | 'replace';
    spine: { text: string; direction: 'down' | 'up'; widthMm: number } | null;
  };
}

/** A document's confirmed page design. Order `files`: the file itself, or the book and cover made from it. */
export interface PrintDesign {
  mode: 'bw' | 'color' | 'smart';
  pageRange: string | null;
  colourPages: string;
  book: { binding: string; doubleSided: boolean } | null;
  files: PrintFile[];
}

/** Lets the design page work on one file without signing in. Works for 3 hours. */
export interface DesignLink {
  exp: number;
  t: string;
  url: string;
}

/**
 * `placed` is paid and waiting for the shop. `rejected`, and `cancelled` after payment, are refunded in full.
 * `refunded` is an accepted order Ruxstar refunded in full.
 */
export type OrderStatus =
  | 'awaiting_payment'
  | 'placed'
  | 'accepted'
  | 'printing'
  | 'ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'rejected'
  | 'cancelled'
  | 'refunded';

/** Paise. Partial refunds come out of the shop's share and the order carries on. */
export interface OrderRefund {
  amount: number;
  kind: 'full' | 'partial';
  reason: string | null;
  status: 'pending' | 'done';
  at: string;
}

export type ProblemKind = 'not_received' | 'wrong_item' | 'poor_quality' | 'damaged' | 'other';

/** What a customer reported. Photo links work for 10 minutes. */
export interface OrderProblem {
  kind: ProblemKind;
  note: string;
  photos: { id: string; url: string }[];
  status: 'open' | 'resolved';
  reportedAt: string;
  resolution: { outcome: 'refunded' | 'partial' | 'dismissed'; amount: number; note: string; at: string } | null;
}

/** `wanted` waits for the shop's picture, `sent` for the customer, `changes` for a new picture. `expired`: never answered, cancelled without a refund. */
export interface DesignCheck {
  state: 'wanted' | 'sent' | 'changes' | 'approved' | 'expired';
  /** The latest one. Its link works for 10 minutes. */
  picture: { id: string; url: string } | null;
  round: number;
  changes: string | null;
  sentAt: string | null;
  answerBy: string | null;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface OrderAddress {
  name: string;
  /** 10 digits. */
  phone: string;
  line: string;
  /** Gate, block or landmark. Optional, up to 120 characters. */
  landmark?: string | null;
  city: string;
  pincode: string;
  /** A pin from the phone. Without it the API looks the address up on the map. */
  point?: GeoPoint | null;
}

/** As much of the address as the customer filled in, so the quote can price delivery by distance. */
export type QuoteAddress = Partial<Pick<OrderAddress, 'line' | 'city' | 'pincode' | 'landmark' | 'point'>>;

/** What the customer picks. `options` is option → value; documents also need `colour`. */
export interface OrderChoice {
  shopId: string;
  product: PodProduct;
  options: Record<string, string>;
  colour?: 'bw' | 'color';
  quantity: number;
  fileIds: string[];
  /** Documents: pages to estimate with before a file is added. */
  pages?: number;
  /** Documents: the pages to print from a PDF, like "1-3, 5". A file left out prints every page. */
  pageRanges?: { fileId: string; pages: string }[];
  /** Needed when the size or paper size is Custom. */
  customSize?: { width: number; height: number; unit: 'cm' | 'in' | 'ft' };
  /** Any case. The API checks it and takes it off the items. */
  couponCode?: string;
  address?: QuoteAddress;
  /** On a quote, for products with `byCourier`: the courier picked, or null for the recommended one. */
  courier?: number | null;
  /** Delivery when left out. Pickup only at shops with `pickup`; it has no delivery charge. */
  method?: 'delivery' | 'pickup';
}

/** Paise. `units` is pieces, or pages times copies for documents. `total` is items less the discount, plus the platform fee and delivery. */
export interface OrderPrice {
  units: number;
  unitPrice: number;
  extrasPerUnit: number;
  /** The chosen options `extrasPerUnit` adds up. Missing on older orders. */
  extras?: { option: string; value: string; price: number }[];
  /** Documents with both kinds of page, or a book cover: each priced on its own, before the extras. */
  parts?: { what: 'bw' | 'color' | 'cover'; units: number; unitPrice: number }[];
  items: number;
  discount: number;
  coupon: AppliedCoupon | null;
  platformFee: number;
  /** The shop's delivery charge; 0 when it delivers free. */
  delivery: number;
  /** The road distance it was priced on; null when the address isn't on the map yet. */
  deliveryKm: number | null;
  /** On a quote: false while the fee still depends on the address. */
  deliveryKnown?: boolean;
  total: number;
}

/** `offered` waits for a rider to accept; `cancelled` sent it back to the shop. */
export type DeliveryStatus = 'offered' | 'accepted' | 'picked_up' | 'delivered' | 'cancelled';
export type VehicleType = 'bike' | 'scooter';

/** Who is taking an order to the customer: someone on the shop's team, or a Ruxstar delivery partner. Null while the shop delivers it itself. */
export interface OrderDelivery {
  carrier: 'team' | 'partner';
  status: DeliveryStatus;
  rider: { name: string; avatarUrl: string | null; phone: string; vehicle: { type: VehicleType; number: string } } | null;
}

/** A courier company the Ruxstar team booked for an order. */
export interface OrderCourier {
  name: string;
  reference: string;
  trackingUrl: string | null;
  at: string;
  /** The day the courier expects to deliver, YYYY-MM-DD. */
  due?: string | null;
  /** It tried to deliver and couldn't; null once the parcel moves again. */
  failed?: { attempt: number; reason: string | null } | null;
}

/** The customer gives the code to the rider at the door; null once delivered or cancelled. */
export interface CustomerDelivery extends OrderDelivery {
  dropCode: string | null;
}

/** Paise: `pay` is the Ruxstar partner's, out of the shop's share at delivery; 0 for the team. */
export interface ShopDelivery extends OrderDelivery {
  jobId: string;
  pay: number;
  /** A partner offer nobody accepts is cancelled then. */
  offerUntil: string | null;
}

/** GET …/orders/:id/delivery: who can take a ready order. The shop can always deliver it itself. */
/** A paid order the vendor hasn't accepted yet. */
export interface WaitingOrder {
  id: string;
  kind: 'print' | 'shop' | 'grocery';
  orderNo: number;
  shop: string;
  acceptBy: string;
}

/** The packed parcel, for a courier's price: grams and whole centimetres. */
export interface Parcel {
  grams: number;
  length: number;
  breadth: number;
  height: number;
}

/** Automatic delivery, while it is at work. `stuck`: nobody could take it, and `why`. */
export interface Sending {
  state: 'finding' | 'courier' | 'returning' | 'stuck';
  turn: 'team' | 'partner' | 'courier' | null;
  why: string | null;
  hasParcel: boolean;
  /** `charge` in paise, out of the shop's share. */
  courier: { name: string; charge: number; status: string | null; labelUrl: string | null; canCancel: boolean } | null;
}

export interface DeliveryOptions {
  orderStatus: OrderStatus;
  canAssign: boolean;
  reason: string | null;
  /** A courier may take it, so ask for the parcel's weight and size when it is marked ready. */
  askParcel?: boolean;
  /** People on the team with "Deliver orders"; `ready` once they are delivery verified. */
  team: { placeId: string; name: string; avatarUrl: string | null; vehicle: { type: VehicleType; number: string } | null; ready: boolean }[];
  partner: { available: boolean; reason: string | null; pay: number; distanceKm: number | null; online: number };
}

export type AssignChoice = { carrier: 'team'; placeId: string } | { carrier: 'partner' };

/** A courier company the customer can pick. `charge` is then the delivery fee; `due` is YYYY-MM-DD, printing included. */
export interface CourierChoice {
  id: number;
  name: string;
  charge: number;
  due: string | null;
  labels: string[];
  why: string;
}

export interface Quote extends OrderPrice {
  /** Only when the order goes by courier and the quote asked for them. */
  couriers?: CourierChoice[];
  /** The one in the price. */
  courier?: number;
  pages: number;
  minOrder: number;
  turnaroundDays: number;
  /** Why `couponCode` can't be used; the price is then without it. */
  couponProblem: string | null;
  /** Coupons the customer can pick, best first. */
  offers: CouponOffer[];
}

export interface Order {
  id: string;
  orderNo: number;
  shop: { id: string; name: string };
  product: PodProduct;
  productLabel: string;
  pricing: 'per_unit' | 'per_page';
  options: Record<string, string>;
  colour: 'bw' | 'color' | null;
  quantity: number;
  files: PrintFile[];
  /** Missing from an API before pickup: delivery. */
  method?: 'delivery' | 'pickup';
  /** On a pickup, who collects it and where the shop is. */
  address: OrderAddress;
  note: string | null;
  status: OrderStatus;
  timeline: { status: OrderStatus; at: string }[];
  paidAt: string | null;
  /** The payment gateway's ID for it, once it confirmed the payment. */
  paymentId: string | null;
  /** Oldest first. */
  refunds: OrderRefund[];
  /** Paise, all refunds added up. */
  refunded: number;
  /** Why the shop turned it down, or why it was cancelled. */
  reason: string | null;
  /** While placed: cancelled and refunded if the shop hasn't accepted by then. */
  acceptBy: string | null;
  /** The bank is still confirming the last payment: don't offer to pay again. */
  paymentPending?: boolean;
  /** When the shop says it will be ready: accepted plus the ready-in days, or the later date it moved to. */
  readyBy: string | null;
  /** The shop needed longer: the date it first promised, and why. */
  readyMoved?: { from: string; reason: string; at: string } | null;
  /** The courier company the customer picked and paid for; `courier` is the one that took it. */
  pickedCourier?: { name: string; charge: number; due: string | null };
  deliveredAt: string | null;
  /** The customer can report a problem now: within 48 hours of delivery, or once it is late. */
  canReport: boolean;
  reportUntil: string | null;
  /** The customer can write or change a review until then: 30 days after delivery. Null when it can't be reviewed now. */
  reviewUntil: string | null;
  /** How the delivery itself went, apart from reviews. */
  deliveryRating?: { stars: number; text: string | null } | null;
  /** It can be rated, or changed, until then. Null: not now. */
  rateDeliveryUntil?: string | null;
  problem: OrderProblem | null;
  /** Set when the customer asked to see the design before it is printed. */
  designCheck?: DesignCheck;
  /** GST invoices and credit notes, oldest first. Missing on orders paid before invoicing started. */
  invoices?: InvoiceRef[];
  createdAt: string;
  updatedAt: string;
  price: OrderPrice;
  delivery: CustomerDelivery | null;
  /** Set when a courier company has it. */
  courier?: OrderCourier | null;
}

/** The same order as the shop sees it, with Ruxstar's commission and the shop's payout. */
export interface ShopOrder extends Omit<Order, 'price' | 'delivery'> {
  delivery: ShopDelivery | null;
  sending?: Sending | null;
  /**
   * `payoutLeft` is the payout less partial refunds. With the shop's own coupon, commission is on the items
   * less the discount and the discount comes out of the payout; with Ruxstar's, the payout is as if there were none.
   */
  price: OrderPrice & { commissionBps: number; commission: number; payout: number; payoutLeft: number };
  /** When the shop's share becomes available: 48 hours after delivery, later while a problem is open. */
  releaseAt: string | null;
  releasedAt: string | null;
  /** Paise: the most the shop can refund now. */
  refundable: number;
}

/**
 * A shop's order as someone on its team sees it. The shop's money is null without `earnings.view`,
 * and `refundable` is 0 without `orders.refund`.
 */
export interface TeamOrder extends Omit<ShopOrder, 'price'> {
  price: OrderPrice & { commissionBps: number | null; commission: number | null; payout: number | null; payoutLeft: number | null };
  /** The place at the shop it was opened through. */
  placeId: string;
  permissions: TeamPermission[];
}

/** An order with a reported problem, as the Ruxstar console sees it. */
export interface StaffOrder extends ShopOrder {
  customer: { id: string; name: string; username: string | null };
  vendor: { id: string; name: string };
}

export type ShopOrderView = 'new' | 'active' | 'past';
export type ShopStatus = 'accepted' | 'printing' | 'ready' | 'out_for_delivery' | 'delivered' | 'rejected';
