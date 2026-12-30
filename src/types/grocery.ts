/**
 * Groceries: `/v1/grocery`, its desk `/v1/grocery/desk`, the owner's `/v1/vendor/grocery` routes and the console's
 * `/v1/ruxstar/grocery`. It runs on the local shop engine, so stores, products, carts and orders are the store types with
 * the grocery extras here: fixed packs, perishables, delivery slots and lines the store didn't have. Amounts are paise.
 */
import type { Diet, ProductAboutBody, StoreRules, StoreSetup, StoreSetupOne, VariantInput } from './store';

export type PackUnit = 'g' | 'kg' | 'ml' | 'l' | 'pc';

/** The fixed pack a grocery variant is sold in. `label` is "500 g", "1 kg", "1 L" or "Pack of 6". */
export interface GroceryPack {
  quantity: number;
  unit: PackUnit;
  label: string;
}

/** On a grocery product. Perishables can't be returned. */
export interface GroceryInfo {
  /** A key of `GET /v1/grocery/categories`. */
  category: string;
  perishable: boolean;
}

/** GET /v1/grocery/categories. */
export interface GroceryCategory {
  key: string;
  label: string;
}

/** India's clock, `HH:MM`; `to` before `from` runs past midnight. */
export interface GroceryHours {
  from: string;
  to: string;
}

/** On a grocery store's page. `slots` counts the windows in its week; the dates are at `/{id}/slots`. */
export interface GroceryDelivery {
  asap: boolean;
  /** An ASAP order can be placed now. */
  asapNow: boolean;
  /** When ASAP orders are taken. */
  hours: GroceryHours;
  /** Slots close this long before they start. */
  cutoffMinutes: number;
  slots: number;
}

/** One delivery window on one date. Full ones have `left` 0. */
export interface DeliverySlot {
  slotId: string;
  /** `YYYY-MM-DD`, India time. */
  date: string;
  start: string;
  end: string;
  startAt: string;
  endAt: string;
  /** Can't be picked after this. */
  closesAt: string;
  left: number;
}

/** GET /v1/grocery/{id}/slots: today's and the next days' windows that haven't closed, soonest first. */
export interface GrocerySlots {
  asap: { offered: boolean; now: boolean; whyNot: string | null };
  slots: DeliverySlot[];
}

/** What a delivery order is sent with. */
export type SlotPick = { kind: 'slot'; slotId: string; date: string } | { kind: 'asap' };

/** On a grocery order: the window picked, or as soon as possible. Null for pickup and for local shop orders. */
export type OrderSlot = { kind: 'slot'; slotId: string; date: string; start: string; end: string; startAt: string; endAt: string } | { kind: 'asap' };

/** GET /v1/grocery/rules: Ruxstar's limits, with the commission and platform fee. */
export interface GroceryRules extends Omit<StoreRules, 'maxOptions' | 'maxVariants' | 'maxValues'> {
  /** Pack sizes on one product. */
  maxPacks: number;
  /** Today and this many days in all. */
  slotDays: number;
  /** Windows in a store's week. */
  maxSlots: number;
}

/** The console's `groceryRules` on the grocery module. */
export type GroceryRuleSettings = Omit<GroceryRules, 'commissionBps' | 'platformFee'>;

/** One window in a store's week. `day` 0 is Sunday; `end` before `start` runs past midnight. */
export interface WeeklySlot {
  id: string;
  day: number;
  start: string;
  end: string;
  /** Orders the store takes in it. */
  capacity: number;
}

/** The owner's grocery setup. */
export interface GrocerySetupOne extends StoreSetupOne {
  slots: WeeklySlot[];
  cutoffMinutes: number;
  asap: boolean;
  hours: GroceryHours;
}

/** `slots` replaces the whole week; a slot sent with its `id` keeps it. */
export type GrocerySetupBody = Partial<StoreSetup> & {
  slots?: (Omit<WeeklySlot, 'id'> & { id?: string })[];
  cutoffMinutes?: number;
  asap?: boolean;
  hours?: GroceryHours;
};

/** One pack size: a variant with a pack instead of option values. */
export type PackInput = Omit<VariantInput, 'values'> & { quantity: number; unit: PackUnit };

/** Ready-made sweets, bakery items and groceries, and common ingredients, to fill in a new product. */
export interface ProductStarter {
  title: string;
  category: string;
  perishable: boolean;
  diet: Diet;
  ingredients: string[];
}
export interface ProductStarters {
  groups: { key: string; label: string; items: ProductStarter[] }[];
  ingredients: string[];
}

export interface GroceryProductBody extends ProductAboutBody {
  title: string;
  description?: string | null;
  category: string;
  perishable: boolean;
  /** Sending them replaces the packs; a pack keeps its id by its size. */
  packs: PackInput[];
  hsn?: string | null;
  gstRateBps?: number | null;
  status?: 'live' | 'hidden';
}

export type GroceryProductPatch = Partial<GroceryProductBody>;
