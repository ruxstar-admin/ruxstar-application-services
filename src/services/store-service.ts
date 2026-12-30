import { apiDelete, apiGet, apiGetPage, apiPatch, apiPost, apiPostBytes, apiPut, apiPutBytes, type WriteOptions } from '@/lib/api-client';
import type { AssignChoice, DeliveryOptions, Parcel } from '@/types/order';
import type { MyReview, Review } from '@/types/review';
import type {
  BannedCategory,
  ConsoleProduct,
  ConsoleProductsQuery,
  ConsoleReturnDecision,
  ConsoleStore,
  ConsoleStoreOne,
  ConsoleStoreOrder,
  ConsoleStoreOrdersQuery,
  ConsoleStoresQuery,
  DeskStore,
  DeskStoreOrder,
  DeskStoreOrdersView,
  MoveStatus,
  MyStoreOrdersView,
  PlaceStoreOrderBody,
  ProductBody,
  ProductCard,
  ProductDetail,
  ProductPatch,
  ProductsQuery,
  QuoteBody,
  ReturnPhotosView,
  ReturnReason,
  StoreCard,
  StoreDetail,
  StoreModule,
  StoreOrder,
  StoreQuote,
  StoreRules,
  StoreSetupBody,
  StoreSetupOne,
  StoresQuery,
  VendorProduct,
  VendorProductsQuery,
} from '@/types/store';

const id = (value: string) => encodeURIComponent(value);
type Done = { done: true };
const trimmed = (text: string | undefined) => text?.trim() || undefined;

/** `/v1/{module}`: stores, their products, pricing the cart, ordering and paying, the customer's orders, returns and product reviews. */
export const storeApi = (module: StoreModule) => {
  const base = `/v1/${module}`;
  return {
    list: (token: string, query: StoresQuery, cursor?: string) =>
      apiGetPage<StoreCard>(base, token, { city: trimmed(query.city), type: query.type, q: trimmed(query.q), cursor }),
    get: (token: string, storeId: string) => apiGet<StoreDetail>(`${base}/${id(storeId)}`, token),
    products: (token: string, query: ProductsQuery, cursor?: string) =>
      apiGetPage<ProductCard>(`${base}/products`, token, {
        city: trimmed(query.city),
        shop: query.shop,
        type: query.type,
        priceMin: query.priceMin === undefined ? undefined : String(query.priceMin),
        priceMax: query.priceMax === undefined ? undefined : String(query.priceMax),
        q: trimmed(query.q),
        inStock: query.inStock === undefined ? undefined : String(query.inStock),
        category: query.category,
        diet: query.diet,
        cursor,
      }),
    product: (token: string, productId: string) => apiGet<ProductDetail>(`${base}/products/${id(productId)}`, token),
    productReviews: (token: string, productId: string, cursor?: string, limit?: number) =>
      apiGetPage<Review>(`${base}/products/${id(productId)}/reviews`, token, { cursor, limit }),
    /** Prices the cart as it is now: stock per line, delivery for the address so far, coupons and `checked` for `code`. */
    quote: (token: string, storeId: string, body: QuoteBody) => apiPost<StoreQuote>(`${base}/${id(storeId)}/quote`, { ...body }, token),
    place: (token: string, storeId: string, body: PlaceStoreOrderBody, options: WriteOptions) =>
      apiPost<{ order: StoreOrder; checkoutUrl: string }>(`${base}/${id(storeId)}/orders`, { ...body }, token, options),
    orders: (token: string, view: MyStoreOrdersView, cursor?: string) => apiGetPage<StoreOrder>(`${base}/orders`, token, { view, cursor }),
    /** While it waits for payment, the API asks Cashfree whether it was paid. */
    order: (token: string, orderId: string) => apiGet<StoreOrder>(`${base}/orders/${id(orderId)}`, token),
    pay: (token: string, orderId: string, returnTo: string) => apiPost<{ checkoutUrl: string }>(`${base}/orders/${id(orderId)}/pay`, { returnTo }, token),
    /** How the delivery itself went, apart from product reviews. Sending it again changes it. */
    rateDelivery: (token: string, orderId: string, body: { stars: number; text: string | null }) => apiPut<StoreOrder>(`${base}/orders/${id(orderId)}/delivery-rating`, token, { ...body }),
    /** Always a full refund. */
    cancel: (token: string, orderId: string, reason: string | undefined, options: WriteOptions) =>
      apiPost<StoreOrder>(`${base}/orders/${id(orderId)}/cancel`, reason ? { reason } : {}, token, options),
    /** Leaving out `lines` returns everything. */
    requestReturn: (token: string, orderId: string, body: { reason: ReturnReason; note?: string; lines?: { lineId: string; quantity: number }[] }, options: WriteOptions) =>
      apiPost<StoreOrder>(`${base}/orders/${id(orderId)}/return`, { ...body }, token, options),
    /** One product of a delivered order, in the shape `RateOrderCard` takes; `orderId` is the order. */
    productReview: (productId: string) => ({
      mine: (token: string, orderId: string) => apiGet<MyReview | null>(`${base}/orders/${id(orderId)}/products/${id(productId)}/review`, token),
      write: (token: string, orderId: string, body: { rating: number; text?: string | null }) =>
        apiPut<MyReview>(`${base}/orders/${id(orderId)}/products/${id(productId)}/review`, token, { ...body }),
      remove: (token: string, orderId: string) => apiDelete<Done>(`${base}/orders/${id(orderId)}/products/${id(productId)}/review`, token),
    }),
  };
};

/** `/v1/shop`: local shops, with Ruxstar's limits. */
export const StoreService = {
  ...storeApi('shop'),
  rules: (token: string) => apiGet<StoreRules>('/v1/shop/rules', token),
};

/** The owner's products, the same for both: `/v1/vendor` for shops, `/v1/vendor/grocery` for groceries. */
export const vendorProductsApi = (module: StoreModule) => {
  const base = module === 'shop' ? '/v1/vendor' : `/v1/vendor/${module}`;
  return {
    products: (token: string, businessId: string, query: VendorProductsQuery, cursor?: string) =>
      apiGetPage<VendorProduct>(`${base}/businesses/${id(businessId)}/products`, token, { ...query, q: trimmed(query.q), cursor }),
    get: (token: string, productId: string) => apiGet<VendorProduct>(`${base}/products/${id(productId)}`, token),
    remove: (token: string, productId: string) => apiDelete<Done>(`${base}/products/${id(productId)}`, token),
    setPhoto: (token: string, productId: string, jpeg: Uint8Array<ArrayBuffer>) =>
      apiPutBytes<VendorProduct>(`${base}/products/${id(productId)}/photo`, { data: jpeg, type: 'image/jpeg' }, token),
    removePhoto: (token: string, productId: string) => apiDelete<VendorProduct>(`${base}/products/${id(productId)}/photo`, token),
    /** Adds one of up to 4 photos; the first is the main one. */
    addPhoto: (token: string, productId: string, jpeg: Uint8Array<ArrayBuffer>) =>
      apiPostBytes<VendorProduct>(`${base}/products/${id(productId)}/photos`, { data: jpeg, type: 'image/jpeg' }, token),
    makeMain: (token: string, productId: string, photoId: string) =>
      apiPut<VendorProduct>(`${base}/products/${id(productId)}/photos/${id(photoId)}/main`, token, {}),
    removeOne: (token: string, productId: string, photoId: string) =>
      apiDelete<VendorProduct>(`${base}/products/${id(productId)}/photos/${id(photoId)}`, token),
  };
};

/** `/v1/vendor`: the owner's shop setup and products, with the photo. */
export const VendorStoreService = {
  ...vendorProductsApi('shop'),
  setup: (token: string, businessId: string) => apiGet<StoreSetupOne>(`/v1/vendor/businesses/${id(businessId)}/shop`, token),
  saveSetup: (token: string, businessId: string, body: StoreSetupBody) => apiPut<StoreSetupOne>(`/v1/vendor/businesses/${id(businessId)}/shop`, token, { ...body }),
  create: (token: string, businessId: string, body: ProductBody, options: WriteOptions) =>
    apiPost<VendorProduct>(`/v1/vendor/businesses/${id(businessId)}/products`, { ...body }, token, options),
  update: (token: string, productId: string, changes: ProductPatch) => apiPatch<VendorProduct>(`/v1/vendor/products/${id(productId)}`, { ...changes }, token),
};

/** `/v1/{module}/desk`: the orders queue, moving and delivering orders, returns and stock, for the owner and their team. */
export const storeDeskApi = (module: StoreModule) => {
  const base = `/v1/${module}/desk`;
  return {
    stores: (token: string) => apiGetPage<DeskStore>(`${base}/stores`, token).then((p) => p.items),
    orders: (token: string, storeId: string, view: DeskStoreOrdersView, cursor?: string) =>
      apiGetPage<DeskStoreOrder>(`${base}/stores/${id(storeId)}/orders`, token, { view, cursor }),
    order: (token: string, orderId: string) => apiGet<DeskStoreOrder>(`${base}/orders/${id(orderId)}`, token),
    /** One step at a time; a rider's trip moves it by itself. */
    move: (token: string, orderId: string, status: MoveStatus, options: WriteOptions, parcel?: Parcel) =>
      apiPost<DeskStoreOrder>(`${base}/orders/${id(orderId)}/move`, { status, ...(parcel ? { parcel } : {}) }, token, options),
    /** Always a full refund; the customer is told the reason. */
    cancel: (token: string, orderId: string, reason: string, options: WriteOptions) =>
      apiPost<DeskStoreOrder>(`${base}/orders/${id(orderId)}/cancel`, { reason }, token, options),
    deliveryOptions: (token: string, orderId: string) => apiGet<DeliveryOptions>(`${base}/orders/${id(orderId)}/delivery`, token),
    assign: (token: string, orderId: string, choice: AssignChoice, options: WriteOptions) =>
      apiPost<DeskStoreOrder>(`${base}/orders/${id(orderId)}/delivery`, { ...choice }, token, options),
    cancelDelivery: (token: string, orderId: string) => apiDelete<DeskStoreOrder>(`${base}/orders/${id(orderId)}/delivery`, token),
    /** A note is needed to reject; the customer reads it. */
    decideReturn: (token: string, orderId: string, decision: 'approve' | 'reject', note: string | undefined, options: WriteOptions) =>
      apiPost<DeskStoreOrder>(`${base}/orders/${id(orderId)}/return/decide`, { decision, ...(note ? { note } : {}) }, token, options),
    /** The items are back: refunds the customer. */
    received: (token: string, orderId: string, note: string | undefined, options: WriteOptions) =>
      apiPost<DeskStoreOrder>(`${base}/orders/${id(orderId)}/return/received`, note ? { note } : {}, token, options),
    products: (token: string, storeId: string, query: VendorProductsQuery, cursor?: string) =>
      apiGetPage<VendorProduct>(`${base}/stores/${id(storeId)}/products`, token, { ...query, q: trimmed(query.q), cursor }),
    /** Each variant set to the number given. */
    stock: (token: string, productId: string, variants: { variantId: string; stock: number }[]) =>
      apiPut<VendorProduct>(`${base}/products/${id(productId)}/stock`, token, { variants }),
  };
};

export const StoreDeskService = {
  ...storeDeskApi('shop'),
  update: (token: string, productId: string, changes: ProductPatch) => apiPatch<VendorProduct>(`/v1/shop/desk/products/${id(productId)}`, { ...changes }, token),
};

/** `/v1/ruxstar/{module}`: every store, product and order, taking products down and returns. */
export const consoleStoreApi = (module: StoreModule) => {
  const base = `/v1/ruxstar/${module}`;
  return {
    stores: (token: string, query: ConsoleStoresQuery, cursor?: string) =>
      apiGetPage<ConsoleStore>(`${base}/stores`, token, { city: trimmed(query.city), q: trimmed(query.q), cursor }),
    store: (token: string, storeId: string) => apiGet<ConsoleStoreOne>(`${base}/stores/${id(storeId)}`, token),
    products: (token: string, query: ConsoleProductsQuery, cursor?: string) =>
      apiGetPage<ConsoleProduct>(`${base}/products`, token, { ...query, city: trimmed(query.city), q: trimmed(query.q), cursor }),
    product: (token: string, productId: string) => apiGet<ConsoleProduct>(`${base}/products/${id(productId)}`, token),
    /** The store is told the reason; placed orders go on. */
    takeDown: (token: string, productId: string, reason: string, key: string) =>
      apiPost<ConsoleProduct>(`${base}/products/${id(productId)}/take-down`, { reason }, token, { idempotencyKey: key }),
    orders: (token: string, query: ConsoleStoreOrdersQuery, cursor?: string) => apiGetPage<ConsoleStoreOrder>(`${base}/orders`, token, { ...query, cursor }),
    order: (token: string, orderId: string) => apiGet<ConsoleStoreOrder>(`${base}/orders/${id(orderId)}`, token),
    /** A full refund; the customer and the store are told the reason. */
    cancel: (token: string, orderId: string, reason: string, key: string) =>
      apiPost<ConsoleStoreOrder>(`${base}/orders/${id(orderId)}/cancel`, { reason }, token, { idempotencyKey: key }),
    /** Both sides read the note. */
    decideReturn: (token: string, orderId: string, decision: ConsoleReturnDecision, note: string, key: string) =>
      apiPost<ConsoleStoreOrder>(`${base}/orders/${id(orderId)}/return`, { decision, note }, token, { idempotencyKey: key }),
  };
};

/** `/v1/ruxstar/shop`, with the banned categories, which cover groceries too. */
export const ConsoleStoreService = {
  ...consoleStoreApi('shop'),
  banned: (token: string) => apiGetPage<BannedCategory>('/v1/ruxstar/shop/banned', token).then((p) => p.items),
  addBanned: (token: string, body: { key: string; name: string; words: string[] }, key: string) =>
    apiPost<BannedCategory>('/v1/ruxstar/shop/banned', { ...body }, token, { idempotencyKey: key }),
  updateBanned: (token: string, bannedKey: string, patch: { name?: string; words?: string[]; active?: boolean }) =>
    apiPatch<BannedCategory>(`/v1/ruxstar/shop/banned/${id(bannedKey)}`, { ...patch }, token),
};

/** What arrived, on a return. The links open for 10 minutes. */
export const getReturnPhotos = (token: string, module: StoreModule, orderId: string, viewer: 'customer' | 'desk' | 'staff') =>
  apiGet<ReturnPhotosView>(`/v1/${viewer === 'staff' ? `ruxstar/${module}` : viewer === 'desk' ? `${module}/desk` : module}/orders/${id(orderId)}/return/photos`, token);

/** Up to 3, while the return is open. */
export const addReturnPhoto = (token: string, module: StoreModule, orderId: string, jpeg: Uint8Array<ArrayBuffer>, idempotencyKey: string) =>
  apiPostBytes<ReturnPhotosView>(`/v1/${module}/orders/${id(orderId)}/return/photos`, { data: jpeg, type: 'image/jpeg' }, token, {
    headers: { 'Idempotency-Key': idempotencyKey },
    timeoutMs: 3 * 60_000,
  });
