import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { GroceryService } from '@/services/grocery-service';
import { StoreService } from '@/services/store-service';
import type { GroceryCategory, GroceryRules } from '@/types/grocery';
import type { StoreModule, StoreRules } from '@/types/store';
import type { CartLimits } from '../lib/cart';

/** Ruxstar's defaults, used until the rules load or when they can't. */
export const DEFAULT_STORE_RULES: StoreRules = {
  returnDays: 2,
  maxOptions: 2,
  releaseHours: 48,
  holdMinutes: 15,
  acceptHours: 6,
  maxProducts: 500,
  maxVariants: 50,
  maxValues: 10,
  maxLines: 20,
  maxQuantity: 20,
  commissionBps: 0,
  platformFee: 0,
};

export const DEFAULT_GROCERY_RULES: GroceryRules = {
  returnDays: 2,
  releaseHours: 48,
  holdMinutes: 15,
  acceptHours: 2,
  maxProducts: 2000,
  maxPacks: 6,
  maxLines: 50,
  maxQuantity: 20,
  slotDays: 3,
  maxSlots: 42,
  commissionBps: 0,
  platformFee: 0,
};

/** Ruxstar's shop limits: lines per order, pieces per line, options and variants. */
export function useStoreRules(): StoreRules {
  const token = useAuthToken();
  const { data } = useAsyncResource(() => StoreService.rules(token), 'store-rules');
  return data ?? DEFAULT_STORE_RULES;
}

/** Ruxstar's grocery limits: lines, packs and slots. Off, it loads nothing and gives the defaults. */
export function useGroceryRules(on = true): GroceryRules {
  const token = useAuthToken();
  const { data } = useAsyncResource(() => (on ? GroceryService.rules(token) : Promise.resolve(DEFAULT_GROCERY_RULES)), `grocery-rules|${on}`);
  return data ?? DEFAULT_GROCERY_RULES;
}

/** Lines per order and pieces per line, for whichever module the cart is in. */
export function useCartLimits(module: StoreModule): CartLimits {
  const token = useAuthToken();
  const { data } = useAsyncResource<CartLimits>(() => (module === 'shop' ? StoreService.rules(token) : GroceryService.rules(token)), `${module}-rules`);
  const rules = data ?? (module === 'shop' ? DEFAULT_STORE_RULES : DEFAULT_GROCERY_RULES);
  return { maxLines: rules.maxLines, maxQuantity: rules.maxQuantity };
}

/** The grocery categories, in the API's order; undefined until they load. */
export function useGroceryCategories(on = true): GroceryCategory[] | undefined {
  const token = useAuthToken();
  const { data } = useAsyncResource(() => (on ? GroceryService.categories(token) : Promise.resolve([])), `grocery-categories|${on}`);
  return data;
}
