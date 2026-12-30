import { File } from 'expo-file-system';
import { apiDelete, apiGet, apiGetPage, apiPost, apiPut, apiPostBytes, type WriteOptions } from '@/lib/api-client';
import type { DeskStoreOrder } from '@/types/store';
import type { DesignLink, PrintDesign,
  AssignChoice,
  DeliveryOptions,
  Order, Parcel,
  OrderAddress,
  OrderChoice,
  PrintFile,
  ProblemKind,
  Quote,
  ShopOrder,
  ShopOrderView,
  ShopStatus,
  TeamOrder,
  WaitingOrder,
} from '@/types/order';

const UPLOAD_TIMEOUT_MS = 3 * 60_000;
/** One paid order to any of the vendor's shops: `print` for print shops, `store` for local shops and groceries. */
export interface Sale {
  kind: WaitingOrder['kind'];
  print: ShopOrder | null;
  store: DeskStoreOrder | null;
}

const id = (value: string) => encodeURIComponent(value);

/** `/v1/pod`: a customer's print orders, from upload to delivery. */
export const OrderService = {
  /** Reads a picked file and sends its bytes. The API checks the type and counts PDF pages. */
  upload: async (token: string, file: { uri: string; name: string; mimeType?: string | null }): Promise<PrintFile> => {
    const data = await new File(file.uri).bytes();
    return apiPostBytes<PrintFile>(
      '/v1/pod/files',
      { data, type: file.mimeType || 'application/octet-stream' },
      token,
      { headers: { 'X-File-Name': encodeURIComponent(file.name) }, timeoutMs: UPLOAD_TIMEOUT_MS },
    );
  },
  quote: (token: string, choice: OrderChoice) => apiPost<Quote>('/v1/pod/quote', { ...choice }, token),
  /** Opens a file that isn't ordered yet with only these pages, as the shop would get it. */
  preview: (token: string, fileId: string, pages: string | undefined) => apiGet<{ url: string; expiresAt: string }>(`/v1/pod/files/${id(fileId)}/preview`, token, { pages }),
  /** The page for choosing colour pages and designing a book. It opens in a browser, so the link carries its own access. */
  designLink: (token: string, fileId: string) => apiPost<DesignLink>(`/v1/pod/files/${id(fileId)}/design-link`, {}, token),
  design: (token: string, fileId: string, link: Pick<DesignLink, 'exp' | 't'>) =>
    apiGet<{ design: PrintDesign | null }>(`/v1/pod/designs/${id(fileId)}`, token, { exp: String(link.exp), t: link.t }),
  place: (token: string, body: Omit<OrderChoice, 'courier'> & { designCheck?: boolean; courier?: { id: number; charge: number; due: string | null }; address?: OrderAddress; contact?: Pick<OrderAddress, 'name' | 'phone'>; note?: string; returnTo: string }, options: WriteOptions) =>
    apiPost<{ order: Order; checkoutUrl: string }>('/v1/pod/orders', { ...body }, token, options),
  /** A fresh checkout link for an order still waiting for payment. */
  pay: (token: string, orderId: string, returnTo: string) => apiPost<{ checkoutUrl: string }>(`/v1/pod/orders/${id(orderId)}/pay`, { returnTo }, token),
  list: (token: string, cursor?: string) => apiGetPage<Order>('/v1/pod/orders', token, { cursor }),
  /** While it waits for payment, the API asks Cashfree whether it was paid. */
  get: (token: string, orderId: string) => apiGet<Order>(`/v1/pod/orders/${id(orderId)}`, token),
  /** Approves the picture of the design, or says what to change. */
  answerDesign: (token: string, orderId: string, body: { answer: 'approve' | 'changes'; pictureId: string; changes?: string }, options: WriteOptions) =>
    apiPost<Order>(`/v1/pod/orders/${id(orderId)}/design`, { ...body }, token, options),
  /** How the delivery itself went, apart from reviews. Sending it again changes it. */
  rateDelivery: (token: string, orderId: string, body: { stars: number; text: string | null }) => apiPut<Order>(`/v1/pod/orders/${id(orderId)}/delivery-rating`, token, { ...body }),
  cancel: (token: string, orderId: string, options: WriteOptions) => apiPost<Order>(`/v1/pod/orders/${id(orderId)}/cancel`, undefined, token, options),
  fileLink: (token: string, orderId: string, fileId: string) =>
    apiGet<{ url: string; expiresAt: string }>(`/v1/pod/orders/${id(orderId)}/files/${id(fileId)}`, token),
  /** Within 48 hours of delivery, or once the order is late. One report per order. */
  reportProblem: (token: string, orderId: string, body: { kind: ProblemKind; note: string }, options: WriteOptions) =>
    apiPost<Order>(`/v1/pod/orders/${id(orderId)}/problem`, { ...body }, token, options),
  /** Up to 3, while Ruxstar hasn't settled it. */
  addProblemPhoto: (token: string, orderId: string, jpeg: Uint8Array<ArrayBuffer>, idempotencyKey: string) =>
    apiPostBytes<Order>(`/v1/pod/orders/${id(orderId)}/problem/photos`, { data: jpeg, type: 'image/jpeg' }, token, {
      headers: { 'Idempotency-Key': idempotencyKey },
      timeoutMs: UPLOAD_TIMEOUT_MS,
    }),
};

/** `/v1/vendor/orders`: orders to a vendor's shops, once paid. */
export const ShopOrderService = {
  list: (token: string, filters: { view?: ShopOrderView; business?: string }, cursor?: string) =>
    apiGetPage<ShopOrder>('/v1/vendor/orders', token, { ...filters, cursor }),
  /** Orders to every print shop, local shop and grocery store, newest first. */
  all: (token: string, filters: { view?: ShopOrderView; business?: string; from?: string; to?: string }, cursor?: string) =>
    apiGetPage<Sale>('/v1/vendor/orders/all', token, { ...filters, cursor }),
  /** Paid orders not accepted yet, in print, shops and groceries, the soonest to run out first. */
  waiting: async (token: string) => (await apiGetPage<WaitingOrder>('/v1/vendor/orders/waiting', token)).items,
  get: (token: string, orderId: string) => apiGet<ShopOrder>(`/v1/vendor/orders/${id(orderId)}`, token),
  move: (token: string, orderId: string, status: ShopStatus, reason: string | undefined, options: WriteOptions, parcel?: Parcel) =>
    apiPost<ShopOrder>(`/v1/vendor/orders/${id(orderId)}/status`, { status, ...(reason ? { reason } : {}), ...(parcel ? { parcel } : {}) }, token, options),
  fileLink: (token: string, orderId: string, fileId: string) =>
    apiGet<{ url: string; expiresAt: string }>(`/v1/vendor/orders/${id(orderId)}/files/${id(fileId)}`, token),
  /** Paise, out of the shop's share, up to `refundable`. The order carries on. */
  refund: (token: string, orderId: string, amount: number, reason: string, options: WriteOptions) =>
    apiPost<ShopOrder>(`/v1/vendor/orders/${id(orderId)}/refund`, { amount, reason }, token, options),
  /** While it is being made: the ready date moves on by `days`, and the customer sees why. */
  delay: (token: string, orderId: string, days: number, reason: string, options: WriteOptions) =>
    apiPost<ShopOrder>(`/v1/vendor/orders/${id(orderId)}/ready-date`, { days, reason }, token, options),
  /** A picture of the design for the customer to approve, once the order is accepted. */
  sendDesign: (token: string, orderId: string, jpeg: Uint8Array<ArrayBuffer>, idempotencyKey: string) =>
    apiPostBytes<ShopOrder>(`/v1/vendor/orders/${id(orderId)}/design`, { data: jpeg, type: 'image/jpeg' }, token, { headers: { 'Idempotency-Key': idempotencyKey }, timeoutMs: UPLOAD_TIMEOUT_MS }),
  deliveryOptions: (token: string, orderId: string) => apiGet<DeliveryOptions>(`/v1/vendor/orders/${id(orderId)}/delivery`, token),
  /** A ready order, with someone on the team or offered to Ruxstar partners in the shop's city. */
  assign: (token: string, orderId: string, choice: AssignChoice, options: WriteOptions) =>
    apiPost<ShopOrder>(`/v1/vendor/orders/${id(orderId)}/delivery`, { ...choice }, token, options),
  /** Before pickup only. */
  cancelDelivery: (token: string, orderId: string) => apiDelete<ShopOrder>(`/v1/vendor/orders/${id(orderId)}/delivery`, token),
};

/** `/v1/employment`: a shop's orders for the people on its team, each action behind its permission. */
export const TeamOrderService = {
  /** `placeId` is the place at the shop from the Work area. */
  list: (token: string, placeId: string, filters: { view?: ShopOrderView }, cursor?: string) =>
    apiGetPage<TeamOrder>(`/v1/employment/${id(placeId)}/orders`, token, { ...filters, cursor }),
  get: (token: string, orderId: string) => apiGet<TeamOrder>(`/v1/employment/orders/${id(orderId)}`, token),
  /** `orders.move`, or `orders.reject` to turn it down. */
  move: (token: string, orderId: string, status: ShopStatus, reason: string | undefined, options: WriteOptions, parcel?: Parcel) =>
    apiPost<TeamOrder>(`/v1/employment/orders/${id(orderId)}/status`, { status, ...(reason ? { reason } : {}), ...(parcel ? { parcel } : {}) }, token, options),
  fileLink: (token: string, orderId: string, fileId: string) =>
    apiGet<{ url: string; expiresAt: string }>(`/v1/employment/orders/${id(orderId)}/files/${id(fileId)}`, token),
  refund: (token: string, orderId: string, amount: number, reason: string, options: WriteOptions) =>
    apiPost<TeamOrder>(`/v1/employment/orders/${id(orderId)}/refund`, { amount, reason }, token, options),
  /** `orders.move`, like the owner's. */
  delay: (token: string, orderId: string, days: number, reason: string, options: WriteOptions) =>
    apiPost<TeamOrder>(`/v1/employment/orders/${id(orderId)}/ready-date`, { days, reason }, token, options),
  /** A picture of the design for the customer to approve, once the order is accepted. */
  sendDesign: (token: string, orderId: string, jpeg: Uint8Array<ArrayBuffer>, idempotencyKey: string) =>
    apiPostBytes<TeamOrder>(`/v1/employment/orders/${id(orderId)}/design`, { data: jpeg, type: 'image/jpeg' }, token, { headers: { 'Idempotency-Key': idempotencyKey }, timeoutMs: UPLOAD_TIMEOUT_MS }),
  /** `orders.move`, like the owner's. */
  deliveryOptions: (token: string, orderId: string) => apiGet<DeliveryOptions>(`/v1/employment/orders/${id(orderId)}/delivery`, token),
  assign: (token: string, orderId: string, choice: AssignChoice, options: WriteOptions) =>
    apiPost<TeamOrder>(`/v1/employment/orders/${id(orderId)}/delivery`, { ...choice }, token, options),
  cancelDelivery: (token: string, orderId: string) => apiDelete<TeamOrder>(`/v1/employment/orders/${id(orderId)}/delivery`, token),
};
