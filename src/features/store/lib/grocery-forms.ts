import { rupeesText } from '@/features/vendor/lib/pod';
import type { GroceryHours, GrocerySetupBody, GrocerySetupOne, PackInput, PackUnit, WeeklySlot } from '@/types/grocery';
import type { ProductDetail } from '@/types/store';
import { packLabel } from './grocery';
import { MAX_STOCK, tableProblem, variantsOf, type VariantRow } from './variants';

const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_MINUTES = 24 * 60;

// The week of delivery slots.

/** One slot as typed. `id` is the saved slot's, kept so its orders keep their places; `key` tells rows apart. */
export interface SlotDraft {
  key: string;
  id?: string;
  day: number;
  start: string;
  end: string;
  capacity: string;
}

export const MAX_CAPACITY = 500;

let drafted = 0;
const draftKey = () => `new${(drafted += 1)}`;

const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const clockOf = (minutes: number) => {
  const m = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export const slotDraftsOf = (slots: readonly WeeklySlot[]): SlotDraft[] =>
  slots.map((s) => ({ key: s.id, id: s.id, day: s.day, start: s.start, end: s.end, capacity: String(s.capacity) }));

/** A new slot on `day`: two hours from where that day's last slot ends, or 9 to 11 am, taking as many orders as it did. */
export function addSlot(drafts: readonly SlotDraft[], day: number): SlotDraft[] {
  const last = drafts.filter((d) => d.day === day).at(-1);
  const start = last ? last.end : '09:00';
  return [...drafts, { key: draftKey(), day, start, end: clockOf(minutesOf(start) + 120), capacity: last?.capacity ?? '10' }];
}

/**
 * Every other day gets `from`'s slots. A day's slot with the same times keeps its id, so orders already in it keep
 * their places.
 */
export function copyDay(drafts: readonly SlotDraft[], from: number): SlotDraft[] {
  const source = drafts.filter((d) => d.day === from);
  const others = [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== from);
  const copies = others.flatMap((day) =>
    source.map((s) => {
      const same = drafts.find((d) => d.day === day && d.start === s.start && d.end === s.end);
      return { ...s, key: same?.key ?? draftKey(), id: same?.id, day };
    }),
  );
  return [...drafts.filter((d) => d.day === from), ...copies].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
}

/** Where a slot sits in its day, in minutes; an end before the start runs past midnight. */
const span = (s: Pick<SlotDraft, 'start' | 'end'>): [number, number] => {
  const from = minutesOf(s.start);
  const to = minutesOf(s.end);
  return [from, to > from ? to : to + DAY_MINUTES];
};

const capacityOf = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);

/** What's wrong with the week, as the API checks it; null when it can be saved. */
export function slotsProblem(drafts: readonly SlotDraft[], maxSlots: number): string | null {
  if (drafts.length > maxSlots) return `Ruxstar allows up to ${maxSlots} delivery slots in a week.`;
  for (const d of drafts) {
    if (d.start === d.end) return `${DAY_NAME[d.day]} ${d.start}: a slot ends after it starts.`;
    const capacity = capacityOf(d.capacity);
    if (capacity === null || capacity < 1 || capacity > MAX_CAPACITY) return `${DAY_NAME[d.day]} ${d.start}: take 1 to ${MAX_CAPACITY} orders in a slot.`;
  }
  for (const [i, d] of drafts.entries()) {
    const [a0, a1] = span(d);
    const clash = drafts.find((o, k) => k !== i && o.day === d.day && span(o)[0] < a1 && a0 < span(o)[1]);
    if (clash) return `Two ${DAY_NAME[d.day]} slots overlap: ${d.start}–${d.end} and ${clash.start}–${clash.end}.`;
  }
  return null;
}

/** The week as the API takes it. Call after `slotsProblem` comes back null. */
export const slotsBody = (drafts: readonly SlotDraft[]): NonNullable<GrocerySetupBody['slots']> =>
  [...drafts]
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
    .map((d) => ({ ...(d.id ? { id: d.id } : {}), day: d.day, start: d.start, end: d.end, capacity: capacityOf(d.capacity) ?? 1 }));

/** A grocery store's delivery times as typed: ASAP and its hours, the cutoff, and the week of slots. */
export interface DeliveryTimesDraft {
  asap: boolean;
  hours: GroceryHours;
  cutoffMinutes: number;
  slots: SlotDraft[];
}

export const deliveryTimesOf = (setup: Pick<GrocerySetupOne, 'asap' | 'hours' | 'cutoffMinutes' | 'slots'>): DeliveryTimesDraft => ({
  asap: setup.asap,
  hours: { ...setup.hours },
  cutoffMinutes: setup.cutoffMinutes,
  slots: slotDraftsOf(setup.slots),
});

/** What stops the delivery times saving; a store that delivers needs slots or ASAP for customers to pick a time. */
export function deliveryTimesProblem(draft: DeliveryTimesDraft, delivery: boolean, maxSlots: number): string | null {
  if (draft.hours.from === draft.hours.to) return 'As soon as possible hours end after they start.';
  if (delivery && !draft.asap && !draft.slots.length) return 'Add delivery slots or take orders as soon as possible, so customers can pick a time.';
  return slotsProblem(draft.slots, maxSlots);
}

/** The delivery times as the API takes them. */
export const deliveryTimesBody = (draft: DeliveryTimesDraft): Pick<GrocerySetupBody, 'asap' | 'hours' | 'cutoffMinutes' | 'slots'> => ({
  asap: draft.asap,
  hours: draft.hours,
  cutoffMinutes: draft.cutoffMinutes,
  slots: slotsBody(draft.slots),
});

// Pack sizes.

/** One pack size as typed: a variant row with its size instead of option values. */
export interface PackRow extends VariantRow {
  key: string;
  quantity: string;
  unit: PackUnit;
}

const quantityOf = (text: string) => (/^\d+(\.\d{1,3})?$/.test(text.trim()) ? Number(text.trim()) : null);

/** "500 g", or "New pack" until the size is typed. */
export function packName(row: Pick<PackRow, 'quantity' | 'unit'>): string {
  const q = quantityOf(row.quantity);
  return q && q > 0 ? packLabel(q, row.unit) : 'New pack';
}

export const newPackRow = (from?: Pick<PackRow, 'unit'>): PackRow => ({ key: draftKey(), values: [], on: true, price: '', mrp: '', stock: '', sku: '', quantity: '', unit: from?.unit ?? 'g' });

/** A saved product's packs; a product with none yet starts with one empty pack. */
export function packRowsOf(product: Pick<ProductDetail, 'variants'> | null): PackRow[] {
  const rows = (product?.variants ?? []).map((v) => ({
    key: v.id,
    values: [],
    on: true,
    price: rupeesText(v.price),
    mrp: rupeesText(v.mrp),
    stock: String(v.stock),
    sku: v.sku ?? '',
    quantity: v.pack ? String(v.pack.quantity) : '',
    unit: v.pack?.unit ?? 'g',
  }));
  return rows.length ? rows : [newPackRow()];
}

/** What's wrong with the packs, in one sentence; null when they can be saved. */
export function packsProblem(rows: readonly PackRow[], maxPacks: number): string | null {
  if (!rows.length) return 'Add at least one pack size.';
  if (rows.length > maxPacks) return `Up to ${maxPacks} pack sizes.`;
  for (const [i, r] of rows.entries()) {
    const q = quantityOf(r.quantity);
    if (q === null || q <= 0 || q > MAX_STOCK) return `Pack ${i + 1}: enter its size, like 500 g or a pack of 6.`;
    if (r.unit === 'pc' && !Number.isInteger(q)) return `Pack ${i + 1}: a pack of pieces is a whole number.`;
  }
  const names = rows.map(packName);
  const twice = names.find((n, i) => names.indexOf(n) !== i);
  if (twice) return `Two packs are ${twice}. Each size once.`;
  return tableProblem(
    [],
    rows.map((r) => ({ ...r, values: [packName(r)] })),
    { maxOptions: 0, maxValues: 0, maxVariants: maxPacks },
  );
}

/** The packs as the API takes them. Call after `packsProblem` comes back null. */
export const packsOf = (rows: readonly PackRow[]): PackInput[] => {
  const variants = variantsOf(rows);
  return rows.map((r, i) => ({ ...variants[i]!, quantity: quantityOf(r.quantity) ?? 0, unit: r.unit }));
};

/** Whether the packs differ from the saved product's, so the update needs to send them. */
export function packsChanged(product: Pick<ProductDetail, 'variants'>, rows: readonly PackRow[]): boolean {
  const next = packsOf(rows);
  if (next.length !== product.variants.length) return true;
  return next.some((p, i) => {
    const was = product.variants[i];
    return (
      !was?.pack ||
      was.pack.quantity !== p.quantity ||
      was.pack.unit !== p.unit ||
      was.price !== p.price ||
      was.mrp !== p.mrp ||
      was.stock !== p.stock ||
      (was.sku ?? null) !== p.sku
    );
  });
}
