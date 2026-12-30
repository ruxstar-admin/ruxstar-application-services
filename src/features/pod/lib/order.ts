import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { money, OPTION_LABELS } from '@/features/vendor/lib/pod';
import type { DesignCheck,
  DeliveryStatus,
  Order,
  OrderDelivery,
  OrderPrice,
  OrderProblem,
  OrderRefund,
  OrderStatus,
  PrintFile,
  ProblemKind,
  ShopOrder,
  ShopStatus,
  VehicleType,
} from '@/types/order';
import type { ShopProduct } from '@/types/shop';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: 'Waiting for payment',
  placed: 'Waiting for the shop',
  accepted: 'Accepted',
  printing: 'Printing',
  ready: 'Ready',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  rejected: 'Turned down',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

/** The vendor's words for the same steps. */
export const SHOP_STATUS_LABEL: Record<OrderStatus, string> = { ...STATUS_LABEL, placed: 'New', awaiting_payment: 'Not paid' };

export const STATUS_TONE: Record<OrderStatus, 'neutral' | 'accent' | 'success' | 'warning' | 'error'> = {
  awaiting_payment: 'warning',
  placed: 'accent',
  accepted: 'accent',
  printing: 'accent',
  ready: 'accent',
  out_for_delivery: 'accent',
  delivered: 'success',
  rejected: 'error',
  cancelled: 'neutral',
  refunded: 'neutral',
};

export const isFinished = (status: OrderStatus) => ['delivered', 'rejected', 'cancelled', 'refunded'].includes(status);
/** Turned down, cancelled or refunded in full: nothing left to make. */
export const isClosed = (status: OrderStatus) => status === 'rejected' || status === 'cancelled' || status === 'refunded';

/** After delivery the customer can open the files for 7 days, then they are deleted. The shop can for 24 hours. */
const FILES_KEPT_MS = { customer: 7 * 24 * 60 * 60_000, shop: 24 * 60 * 60_000 };
export const filesKept = (order: Pick<Order, 'status' | 'deliveredAt'>, who: 'customer' | 'shop', now = Date.now()) =>
  !isClosed(order.status) && !(order.status === 'delivered' && order.deliveredAt && now > Date.parse(order.deliveredAt) + FILES_KEPT_MS[who]);

export const PROBLEM_LABEL: Record<ProblemKind, string> = {
  not_received: "It didn't arrive",
  wrong_item: 'Wrong print',
  poor_quality: 'Poor print quality',
  damaged: 'Arrived damaged',
  other: 'Something else',
};
export const PROBLEM_KINDS = Object.keys(PROBLEM_LABEL) as ProblemKind[];
export const PROBLEM_PHOTOS_MAX = 3;

/** "Thu, 14 Nov" */
export const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
/** "Moved from Sat, 2 Jan: waiting for paper", once a shop needed longer. */
export const readyMovedLine = (order: Pick<Order, 'readyMoved'>) => (order.readyMoved ? `Moved from ${dayLabel(order.readyMoved.from)}: ${order.readyMoved.reason}` : null);

export const refundLine = (refund: OrderRefund) =>
  refund.status === 'done' ? `${money(refund.amount)} refunded to how you paid. Banks take up to 7 days to show it.` : `Refunding ${money(refund.amount)}…`;

/** What Ruxstar decided, in the customer's words or the shop's. */
export function resolutionLine(problem: OrderProblem, forShop: boolean): string {
  const r = problem.resolution;
  if (!r) return forShop ? 'Ruxstar is looking into it. Your share is held until then.' : 'Ruxstar is looking into it and will reply here.';
  if (r.outcome === 'dismissed') return `Closed without a refund: ${r.note}`;
  return `${money(r.amount)} refunded${forShop && r.outcome === 'partial' ? ' from your share' : ''}: ${r.note}`;
}

/** A pickup order's own words for being ready and handed over. */
export const statusLabel = (order: Pick<Order, 'status'> & { method?: Order['method'] }, labels: Record<OrderStatus, string> = STATUS_LABEL) =>
  order.method === 'pickup' && order.status === 'ready' ? 'Ready to collect' : order.method === 'pickup' && order.status === 'delivered' ? 'Collected' : labels[order.status];

const PATH: OrderStatus[] = ['placed', 'accepted', 'printing', 'ready', 'out_for_delivery', 'delivered'];

/** The progress list: every step on the way, with when it happened. Skipped steps count as done. */
export function progressOf(order: Pick<Order, 'status' | 'timeline'> & { method?: Order['method'] }) {
  const path = order.method === 'pickup' ? PATH.filter((s) => s !== 'out_for_delivery') : PATH;
  const reached = path.indexOf(order.status);
  return path.map((status, i) => ({
    key: status,
    label: statusLabel({ status, method: order.method }),
    at: i <= reached ? order.timeline.find((t) => path.indexOf(t.status) >= i)?.at : undefined,
  }));
}

/** "Size XL · Double-sided · Colour" */
export function choiceLine(order: Pick<Order, 'options' | 'colour'> & { price?: Pick<OrderPrice, 'parts'> }): string {
  const parts = Object.entries(order.options).map(([option, value]) =>
    option === 'doubleSided' ? value : `${OPTION_LABELS[option] ?? option} ${value}`,
  );
  const mixed = order.price?.parts?.some((p) => p.what === 'bw') && order.price.parts.some((p) => p.what === 'color');
  if (order.colour) parts.push(mixed ? 'Colour and black & white pages' : order.colour === 'bw' ? 'Black & white' : 'Colour');
  return parts.join(' · ');
}

export const quantityLine = (order: Pick<Order, 'pricing' | 'quantity' | 'productLabel'>) =>
  order.pricing === 'per_page' ? `${order.quantity} ${order.quantity === 1 ? 'copy' : 'copies'}` : `${order.productLabel} × ${order.quantity}`;

/** "Paper size A4"; a double-sided choice already says what it is. */
const optionLine = (option: string, value: string) => (option === 'doubleSided' ? value : `${OPTION_LABELS[option] ?? option} ${value}`);

/** Itemised lines for a price, in paise. A coupon's line is `negative`: it comes off the items. */
/** "3 colour pages × ₹10" */
const partLine = (p: NonNullable<OrderPrice['parts']>[number]) =>
  `${p.units} ${p.what === 'cover' ? (p.units === 1 ? 'cover' : 'covers') : `${p.what === 'bw' ? 'black & white' : 'colour'} ${p.units === 1 ? 'page' : 'pages'}`} × ${money(p.unitPrice)}`;

export function priceLines(price: OrderPrice, pricing: 'per_unit' | 'per_page') {
  const unit = pricing === 'per_page' ? (price.units === 1 ? 'page' : 'pages') : price.units === 1 ? 'piece' : 'pieces';
  const per = pricing === 'per_page' ? 'page' : 'piece';
  const lines: { label: string; amount: number; negative?: boolean; text?: string }[] = price.parts?.length
    ? price.parts.map((p) => ({ label: partLine(p), amount: p.units * p.unitPrice }))
    : [{ label: `${price.units} ${unit} × ${money(price.unitPrice)}`, amount: price.units * price.unitPrice }];
  if (price.extras?.length) {
    for (const e of price.extras) lines.push({ label: `${optionLine(e.option, e.value)}, ${money(e.price)} a ${per}`, amount: price.units * e.price });
  } else if (price.extrasPerUnit) lines.push({ label: `Extras, ${money(price.extrasPerUnit)} each`, amount: price.units * price.extrasPerUnit });
  if (price.discount && price.coupon) lines.push({ label: `Coupon ${price.coupon.code} · ${price.coupon.label}`, amount: price.discount, negative: true });
  if (price.platformFee) lines.push({ label: 'Platform fee', amount: price.platformFee });
  if (price.deliveryKnown === false) lines.push({ label: 'Delivery', amount: price.delivery, text: price.delivery ? `From ${money(price.delivery)}, by distance` : 'Depends on your address' });
  else if (price.deliveryKnown && !price.delivery) lines.push({ label: 'Delivery', amount: 0, text: 'Free' });
  else if (price.delivery) lines.push({ label: price.deliveryKm ? `Delivery · ${price.deliveryKm} km` : 'Delivery', amount: price.delivery });
  return lines;
}

/** A rider has the order or it is offered to one: only they move it on, until it is delivered or handed back. */
export const tripActive = (delivery: Pick<OrderDelivery, 'status'> | null | undefined) =>
  !!delivery && (delivery.status === 'offered' || delivery.status === 'accepted' || delivery.status === 'picked_up');

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  offered: 'Waiting for a rider',
  accepted: 'Rider on the way to the shop',
  picked_up: 'Rider has it',
  delivered: 'Delivered',
  cancelled: 'Delivery cancelled',
};

/** "Bike TS09AB1234" */
export const vehicleLine = (vehicle: { type: VehicleType; number: string }) => `${vehicle.type === 'scooter' ? 'Scooter' : 'Bike'} ${vehicle.number}`;

/** Size, or paper size for documents: an order can't be priced without it. */
export const requiredOption = (product: ShopProduct) => (product.pricing === 'per_page' ? 'paperSize' : 'size');

export type SizeUnit = 'cm' | 'in' | 'ft';
export const SIZE_UNITS: SizeUnit[] = ['cm', 'in', 'ft'];
/** A custom size as typed. */
export interface SizeText {
  width: string;
  height: string;
  unit: SizeUnit;
}

/** 'Custom' and 'Custom shape' need a width and height. */
export const isCustomSize = (value: string | undefined) => !!value?.startsWith('Custom');

export const sizeError = (text: string) => (/^\d{1,4}(\.\d{1,2})?$/.test(text.trim()) && Number(text) > 0 ? undefined : 'Enter a number, such as 30 or 29.7');

/** What the API takes, or undefined until both sides are filled in. It checks the largest size and answers with the limit. */
export const customSizeOf = (size: SizeText) =>
  sizeError(size.width) || sizeError(size.height) ? undefined : { width: Number(size.width), height: Number(size.height), unit: size.unit };

/** The same limits as the API. */
export const customSizeHint = (product: string) => (product === 'flex_banners' ? 'Up to 10 × 20 ft (about 3 × 6 m)' : 'Up to A0 (84.1 × 118.9 cm)');

/** "10 pages × 2 copies = 20 pages" */
export const pagesLine = (pages: number, copies: number) =>
  `${pages} ${pages === 1 ? 'page' : 'pages'} × ${copies} ${copies === 1 ? 'copy' : 'copies'} = ${pages * copies} ${pages * copies === 1 ? 'page' : 'pages'}`;

/** The pages typed for a PDF, like "1-3, 5": how many, or what to fix. Blank is every page. The same rules as the API. */
export function pickedPages(range: string, total: number): { count: number; error?: string } {
  if (!range.trim()) return { count: total };
  const picked = new Set<number>();
  for (const part of range.split(',')) {
    const match = /^\s*(\d{1,5})(?:\s*[-–]\s*(\d{1,5}))?\s*$/.exec(part);
    const from = Number(match?.[1]);
    const to = Number(match?.[2] ?? match?.[1]);
    if (!match || from < 1 || to < from) return { count: 0, error: 'Type the pages like 1-3, 5.' };
    if (to > total) return { count: 0, error: `There is no page ${Math.max(from, total + 1)}. This file has ${total} ${total === 1 ? 'page' : 'pages'}.` };
    for (let n = from; n <= to; n++) picked.add(n);
  }
  return { count: picked.size };
}

/** "4 pages (1-3, 5) · 2.1 MB" */
export const fileLine = (file: PrintFile) => `${file.pages} ${file.pages === 1 ? 'page' : 'pages'}${file.pageRange ? ` (${file.pageRange})` : ''} · ${fileSize(file.bytes)}`;

/** What the shop can move a paid order to next. Turning down is only before accepting; a rider's trip is theirs to move. */
export function nextSteps(order: Pick<ShopOrder, 'status'> & { method?: Order['method']; delivery?: ShopOrder['delivery']; sending?: ShopOrder['sending']; designCheck?: Pick<DesignCheck, 'state'> }): ShopStatus[] {
  // The customer sees the design first; it can't be printed until they approve it.
  if (order.status === 'accepted' && order.designCheck && order.designCheck.state !== 'approved') return [];
  if (tripActive(order.delivery) || (order.sending && order.sending.state !== 'stuck')) return [];
  switch (order.status) {
    case 'placed':
      return ['accepted', 'rejected'];
    case 'accepted':
      return ['printing', 'ready'];
    case 'printing':
      return ['ready'];
    case 'ready':
      return order.method === 'pickup' ? ['delivered'] : ['out_for_delivery', 'delivered'];
    case 'out_for_delivery':
      return ['delivered'];
    default:
      return [];
  }
}

export const STEP_ACTION: Record<ShopStatus, string> = {
  accepted: 'Accept order',
  rejected: 'Turn down',
  printing: 'Start printing',
  ready: 'Mark ready',
  out_for_delivery: 'Out for delivery',
  delivered: 'Mark delivered',
};
export const stepAction = (order: { method?: Order['method'] }, status: ShopStatus) => (order.method === 'pickup' && status === 'delivered' ? 'Mark collected' : STEP_ACTION[status]);

/** Where the checkout page sends the customer back to: a screen that closes itself. */
export const checkoutReturn = () => Linking.createURL('/pod/paid');

/** Opens the checkout page in the system browser and waits until it sends the customer back or they close it. */
export async function openCheckout(url: string): Promise<void> {
  await WebBrowser.openAuthSessionAsync(url, checkoutReturn());
}

export const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
