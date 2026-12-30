import type { Diet, ProductAboutBody, ProductDetail, ProductSpec, SellUnit, StoreMethod, StoreSetup } from '@/types/store';

export const DIET_LABEL: Record<Diet, string> = { veg: 'Veg', egg: 'Has egg', non_veg: 'Non-veg' };
export const DIETS = Object.keys(DIET_LABEL) as Diet[];
/** "all" and each diet, for the filter chips. */
export const DIET_CHIPS: { key: Diet | 'all'; label: string }[] = [{ key: 'all', label: 'Any food' }, ...DIETS.map((d) => ({ key: d, label: DIET_LABEL[d] }))];

export const SELL_UNITS: SellUnit[] = ['piece', 'kg', 'g', 'litre', 'kilolitre', 'ml', 'pack', 'box', 'dozen', 'pair', 'set', 'metre', 'sq ft'];
export const MAX_PHOTOS = 4;
export const MAX_INGREDIENTS = 40;
export const MAX_SPECS = 15;
export const DISCLAIMER_MAX = 500;

/** The form's side of what a product is made of and how it's sold. */
export interface AboutState {
  food: boolean;
  diet: Diet | null;
  ingredients: string[];
  specs: ProductSpec[];
  disclaimer: string;
  unit: SellUnit | null;
  noReturns: boolean;
}

export const aboutState = (p: ProductDetail | null, food: boolean): AboutState => ({
  food: food || !!p?.diet || !!p?.ingredients?.length,
  diet: p?.diet ?? null,
  ingredients: p?.ingredients ?? [],
  specs: p?.specs ?? [],
  disclaimer: p?.disclaimer ?? '',
  unit: SELL_UNITS.find((u) => u === p?.unit) ?? null,
  noReturns: p?.noReturns ?? false,
});

const filled = (specs: readonly ProductSpec[]) => specs.filter((s) => s.name.trim() || s.value.trim());

/** What stops it being saved, or null. */
export function aboutProblem(a: AboutState): string | null {
  const specs = filled(a.specs);
  if (specs.some((s) => !s.name.trim() || !s.value.trim())) return 'Give each detail a name and a value, or remove it.';
  const names = specs.map((s) => s.name.trim().toLowerCase());
  return new Set(names).size !== names.length ? 'Each detail needs its own name.' : null;
}

export const aboutBody = (a: AboutState): Required<ProductAboutBody> => ({
  diet: a.food ? a.diet : null,
  ingredients: a.food ? a.ingredients : [],
  specs: filled(a.specs).map((s) => ({ name: s.name.trim(), value: s.value.trim() })),
  disclaimer: a.disclaimer.trim() || null,
  unit: a.unit,
  noReturns: a.noReturns,
});

/** Only what differs from the saved product, for an update. */
export function aboutChanges(saved: ProductDetail, a: AboutState): ProductAboutBody {
  const was = aboutBody(aboutState(saved, a.food));
  const now = aboutBody(a);
  return Object.fromEntries(Object.entries(now).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(was[k as keyof typeof was])));
}

/** Adds typed ingredients, split at commas, leaving out ones already there. */
export function addIngredients(list: readonly string[], text: string): string[] {
  const next = [...list];
  for (const raw of text.split(',')) {
    const one = raw.trim().slice(0, 60);
    if (one && next.length < MAX_INGREDIENTS && !next.some((x) => x.toLowerCase() === one.toLowerCase())) next.push(one);
  }
  return next;
}

/** What was picked for this store, or its usual way; never one it doesn't offer. */
export function methodFor(saved: { storeId: string; method: StoreMethod } | null, storeId: string, setup: Pick<StoreSetup, 'delivery' | 'pickup'> | null | undefined): StoreMethod {
  if (saved?.storeId === storeId && (!setup || setup[saved.method])) return saved.method;
  return setup && !setup.delivery ? 'pickup' : 'delivery';
}
