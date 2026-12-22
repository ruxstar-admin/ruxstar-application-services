import type { Ionicons } from '@expo/vector-icons';
import type { StoreModule } from '@/types/store';

/** Where each screen of a store module lives. Local shops are under `store`, groceries under `grocery`. */
export const STORE_PATHS = {
  shop: {
    store: '/(customer)/store/[id]',
    product: '/(customer)/store/product/[id]',
    cart: '/(customer)/store/cart',
    checkout: '/(customer)/store/checkout',
    order: '/(customer)/store/order/[id]',
    /** The deep link the checkout page returns to. */
    paid: '/store/paid',
    desk: '/(customer)/store-desk',
    deskStore: '/(customer)/store-desk/[id]',
    deskOrder: '/(customer)/store-desk/order/[id]',
    deskProducts: '/(customer)/store-desk/[id]/products',
    deskProduct: '/(customer)/store-desk/[id]/product',
    setup: '/(vendor)/businesses/[id]/store',
    consoleStores: '/(admin)/stores',
    consoleStore: '/(admin)/store/[id]',
    consoleProducts: '/(admin)/store-products',
    consoleProduct: '/(admin)/store-product/[id]',
    consoleOrders: '/(admin)/store-orders',
    consoleOrder: '/(admin)/store-order/[id]',
  },
  grocery: {
    store: '/(customer)/grocery/[id]',
    product: '/(customer)/grocery/product/[id]',
    cart: '/(customer)/grocery/cart',
    checkout: '/(customer)/grocery/checkout',
    order: '/(customer)/grocery/order/[id]',
    paid: '/grocery/paid',
    desk: '/(customer)/grocery-desk',
    deskStore: '/(customer)/grocery-desk/[id]',
    deskOrder: '/(customer)/grocery-desk/order/[id]',
    deskProducts: '/(customer)/grocery-desk/[id]/products',
    deskProduct: '/(customer)/grocery-desk/[id]/product',
    setup: '/(vendor)/businesses/[id]/grocery',
    consoleStores: '/(admin)/grocery-stores',
    consoleStore: '/(admin)/grocery-store/[id]',
    consoleProducts: '/(admin)/grocery-products',
    consoleProduct: '/(admin)/grocery-product/[id]',
    consoleOrders: '/(admin)/grocery-orders',
    consoleOrder: '/(admin)/grocery-order/[id]',
  },
} as const satisfies Record<StoreModule, Record<string, string>>;

interface StoreWords {
  /** "Shop" or "Store", for titles. */
  Place: string;
  /** "the shop" or "the store", mid-sentence. */
  place: string;
  /** "local shops" or "grocery stores". */
  places: string;
  /** The orders tab on Your orders. */
  ordersTab: 'shops' | 'groceries';
  /** "Shop desk" or "Grocery desk". */
  desk: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export const STORE_WORDS: Record<StoreModule, StoreWords> = {
  shop: { Place: 'Shop', place: 'shop', places: 'local shops', ordersTab: 'shops', desk: 'Shop desk', icon: 'bag-handle-outline' },
  grocery: { Place: 'Store', place: 'store', places: 'grocery stores', ordersTab: 'groceries', desk: 'Grocery desk', icon: 'basket-outline' },
};

/** The team permissions at the desk; shops' are `store.*`, groceries' `grocery.*`. */
export type DeskAction = 'orders' | 'move' | 'cancel' | 'returns' | 'products' | 'stock';
export const deskPermission = (module: StoreModule, action: DeskAction) => `${module === 'shop' ? 'store' : 'grocery'}.${action}`;

/** The cart's key on this phone: a shop cart stays under the account, a grocery cart beside it. */
export const cartKey = (module: StoreModule, userId: string) => (module === 'shop' ? userId : `${module}:${userId}`);
