import { apiGet, apiGetPage, apiPatch, apiPost, apiPut, type WriteOptions } from '@/lib/api-client';
import type { GroceryCategory, GroceryProductBody, GroceryProductPatch, GroceryRules, GrocerySetupBody, GrocerySetupOne, GrocerySlots, ProductStarters } from '@/types/grocery';
import type { DeskStoreOrder, VendorProduct } from '@/types/store';
import { consoleStoreApi, storeApi, storeDeskApi, vendorProductsApi } from './store-service';

const id = (value: string) => encodeURIComponent(value);

/** `/v1/grocery`: grocery stores on the store engine, with categories and delivery slots. */
export const GroceryService = {
  ...storeApi('grocery'),
  rules: (token: string) => apiGet<GroceryRules>('/v1/grocery/rules', token),
  categories: (token: string) => apiGetPage<GroceryCategory>('/v1/grocery/categories', token).then((p) => p.items),
  starters: (token: string) => apiGet<ProductStarters>('/v1/grocery/starters', token),
  /** Today's and the next days' windows that haven't closed, full ones included, and whether ASAP can be picked now. */
  slots: (token: string, storeId: string) => apiGet<GrocerySlots>(`/v1/grocery/${id(storeId)}/slots`, token),
};

/** `/v1/vendor/grocery`: the owner's grocery setup and products. */
export const VendorGroceryService = {
  ...vendorProductsApi('grocery'),
  setup: (token: string, businessId: string) => apiGet<GrocerySetupOne>(`/v1/vendor/grocery/businesses/${id(businessId)}/grocery`, token),
  saveSetup: (token: string, businessId: string, body: GrocerySetupBody) =>
    apiPut<GrocerySetupOne>(`/v1/vendor/grocery/businesses/${id(businessId)}/grocery`, token, { ...body }),
  create: (token: string, businessId: string, body: GroceryProductBody, options: WriteOptions) =>
    apiPost<VendorProduct>(`/v1/vendor/grocery/businesses/${id(businessId)}/products`, { ...body }, token, options),
  update: (token: string, productId: string, changes: GroceryProductPatch) =>
    apiPatch<VendorProduct>(`/v1/vendor/grocery/products/${id(productId)}`, { ...changes }, token),
};

/** `/v1/grocery/desk`: the shop desk's calls, and marking lines the store doesn't have. */
export const GroceryDeskService = {
  ...storeDeskApi('grocery'),
  update: (token: string, productId: string, changes: GroceryProductPatch) =>
    apiPatch<VendorProduct>(`/v1/grocery/desk/products/${id(productId)}`, { ...changes }, token),
  /** Paid or accepted only. Each line is refunded with a credit note; all of them cancels the order with a full refund. */
  unavailable: (token: string, orderId: string, lineIds: string[], note: string | undefined, options: WriteOptions) =>
    apiPost<DeskStoreOrder>(`/v1/grocery/desk/orders/${id(orderId)}/unavailable`, { lineIds, ...(note ? { note } : {}) }, token, options),
};

/** `/v1/ruxstar/grocery`: every grocery store, product and order. Banned categories are the shop's. */
export const ConsoleGroceryService = consoleStoreApi('grocery');
