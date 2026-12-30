import { money } from '@/features/vendor/lib/pod';
import { clockText, rangeText } from '@/lib/booking/slots';
import type { DeliverySlot, GroceryCategory, GroceryHours, OrderSlot, PackUnit } from '@/types/grocery';
import type { StoreOrderLine, StoreRefund } from '@/types/store';

/** The grocery business types, as Discover's chips and cards name them. */
export const GROCERY_TYPE_LABEL: Record<string, string> = {
  supermarket: 'Supermarket',
  kirana: 'Kirana & general store',
  fruits_vegetables: 'Fruits & vegetables',
  dairy: 'Dairy & eggs',
};
export const GROCERY_TYPES = Object.keys(GROCERY_TYPE_LABEL);

/** A category's name from the API's list; the key itself while the list loads. */
export const categoryLabel = (categories: readonly GroceryCategory[] | undefined, key: string) =>
  categories?.find((c) => c.key === key)?.label ?? key.replace(/_/g, ' ');

/** "500 g", "1 kg", "1 L", "250 ml", "Pack of 6", "1 piece": what the API calls a pack. */
export function packLabel(quantity: number, unit: PackUnit): string {
  const n = Number.isInteger(quantity) ? String(quantity) : String(Number(quantity.toFixed(3)));
  if (unit === 'pc') return quantity === 1 ? '1 piece' : `Pack of ${n}`;
  return `${n} ${unit === 'l' ? 'L' : unit}`;
}

export const PACK_UNITS: { key: PackUnit; label: string }[] = [
  { key: 'g', label: 'g' },
  { key: 'kg', label: 'kg' },
  { key: 'ml', label: 'ml' },
  { key: 'l', label: 'L' },
  { key: 'pc', label: 'pieces' },
];

// Delivery slots.

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 24 * 60 * 60_000;
const IST_MS = 330 * 60_000;

/** Today's date in India, `YYYY-MM-DD`. */
export const indiaDate = (now: number) => new Date(now + IST_MS).toISOString().slice(0, 10);

/** "Today", "Tomorrow", or "Thu 25 Dec" for a `YYYY-MM-DD` date in India. */
export function dateText(date: string, now: number): string {
  const today = indiaDate(now);
  if (date === today) return 'Today';
  if (date === indiaDate(now + DAY_MS)) return 'Tomorrow';
  const d = new Date(`${date}T00:00:00Z`);
  return `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}`;
}

/** "Today, 6–8 pm", "As soon as possible", or null when there's no slot (pickup, local shops). */
export function slotText(slot: OrderSlot | null | undefined, now: number): string | null {
  if (!slot) return null;
  if (slot.kind === 'asap') return 'As soon as possible';
  return `${dateText(slot.date, now)}, ${rangeText(slot.start, slot.end)}`;
}

/** A slot can be picked while it has places and hasn't closed. */
export const slotOpen = (slot: Pick<DeliverySlot, 'left' | 'closesAt'>, now: number) => slot.left > 0 && Date.parse(slot.closesAt) > now;

/** "Full", "2 left", or null while there's room. */
export const leftText = (slot: Pick<DeliverySlot, 'left'>) => (slot.left <= 0 ? 'Full' : slot.left <= 3 ? `${slot.left} left` : null);

/** The slots by date, in the order the API sends them (soonest first). */
export function slotsByDate(slots: readonly DeliverySlot[]): { date: string; slots: DeliverySlot[] }[] {
  const days: { date: string; slots: DeliverySlot[] }[] = [];
  for (const slot of slots) {
    const day = days.find((d) => d.date === slot.date);
    if (day) day.slots.push(slot);
    else days.push({ date: slot.date, slots: [slot] });
  }
  return days;
}

/** "8 am–9 pm"; `to` before `from` runs past midnight. */
export const hoursText = (hours: GroceryHours) => rangeText(hours.from, hours.to);

/** "Slots close 1 hour before they start", "… 45 minutes before …", or "Slots can be picked until they start". */
export function cutoffText(minutes: number): string {
  if (minutes <= 0) return 'Slots can be picked until they start';
  if (minutes % 60 === 0) {
    const h = minutes / 60;
    return `Slots close ${h} hour${h === 1 ? '' : 's'} before they start`;
  }
  return `Slots close ${minutes} minutes before they start`;
}

/** What the store page says about delivery times. */
export function deliveryTimesText(g: { asap: boolean; asapNow: boolean; hours: GroceryHours; slots: number }): { title: string; detail: string | null } {
  const asap = g.asap ? `As soon as possible ${clockText(g.hours.from)}–${clockText(g.hours.to)}${g.asapNow ? ', open now' : ''}` : null;
  if (g.slots && asap) return { title: 'Pick a delivery slot, or as soon as possible', detail: asap };
  if (g.slots) return { title: 'Pick a delivery slot at checkout', detail: null };
  if (asap) return { title: 'Delivered as soon as possible', detail: asap };
  return { title: 'No delivery times set yet', detail: null };
}

// Minimum order.

/** How much more the items need to reach the store's smallest order; 0 once they do. */
export const minOrderGap = (items: number, minOrder: number) => Math.max(0, minOrder - items);

/** "Add ₹120 more to order. Fresh Mart's smallest order is ₹500." */
export const minOrderText = (store: string, items: number, minOrder: number) =>
  `Add ${money(minOrderGap(items, minOrder))} more to order. ${store}’s smallest order is ${money(minOrder)}.`;

// Lines the store didn't have, and returns.

/** Lines that can be sent back: not perishable, not sold without returns, and not already refunded as unavailable. */
export const returnableLines = <L extends Pick<StoreOrderLine, 'perishable' | 'unavailable' | 'noReturn'>>(lines: readonly L[]) =>
  lines.filter((l) => !l.perishable && !l.noReturn && !l.unavailable);

/** Ends the text with a full stop unless it already ends a sentence. */
export const sentence = (text: string) => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

/** Refunds for lines the store didn't have, with the lines' names. The API's reason reads "Not available: …". */
export function lineRefunds(o: { lines: readonly Pick<StoreOrderLine, 'id' | 'title'>[]; refunds: readonly StoreRefund[] }) {
  return o.refunds
    .filter((r) => r.kind === 'line')
    .map((r) => ({ ...r, titles: (r.lineIds ?? []).map((id) => o.lines.find((l) => l.id === id)?.title).filter((t): t is string => !!t) }));
}

/**
 * What marking these lines unavailable refunds, as the API works it out: their totals, less their part of the discount.
 * All the lines left cancels the order and refunds the rest of what was paid, fees included.
 */
export function unavailableSplit(
  o: { lines: readonly Pick<StoreOrderLine, 'id' | 'total' | 'unavailable'>[]; price: { items: number; discount: number; total: number }; refunded: number },
  lineIds: readonly string[],
): { amount: number; whole: boolean } {
  const left = o.lines.filter((l) => !l.unavailable);
  const whole = left.length > 0 && left.every((l) => lineIds.includes(l.id));
  if (whole) return { amount: o.price.total - o.refunded, whole };
  const value = left.filter((l) => lineIds.includes(l.id)).reduce((s, l) => s + l.total, 0);
  const discount = o.price.items ? Math.round((o.price.discount * value) / o.price.items) : 0;
  return { amount: value - discount, whole };
}
