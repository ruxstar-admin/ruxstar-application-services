import { apiGet, apiGetPage } from '@/lib/api-client';
import type { PodProduct } from '@/types/business';
import type { NearestShop, PodTerms, Shop, ShopCard, ShopFilters } from '@/types/shop';

/** `/v1/pod/shops`: live print shops customers can order from. */
export const ShopService = {
  list: (token: string, filters: ShopFilters = {}, cursor?: string) =>
    apiGetPage<ShopCard>('/v1/pod/shops', token, { ...filters, cursor }),
  /** Null when no open shop near there prints it. */
  nearest: (token: string, product: PodProduct, at: { lat: number; lng: number }) => {
    const near = (n: number) => String(Math.round(n * 1e4) / 1e4);
    return apiGet<NearestShop | null>(`/v1/pod/shops/nearest?product=${encodeURIComponent(product)}&lat=${near(at.lat)}&lng=${near(at.lng)}`, token);
  },
  get: (token: string, id: string) => apiGet<Shop>(`/v1/pod/shops/${encodeURIComponent(id)}`, token),
  /** The payment conditions customers see before paying and vendors before opening a shop. */
  terms: (token: string) => apiGet<PodTerms>('/v1/pod/terms', token),
};
