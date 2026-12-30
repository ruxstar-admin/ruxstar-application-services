import { apiGet } from '@/lib/api-client';
import type { Highlights, OrderCounts, StockAlert, TodoItem, UpcomingItem, VendorAlert } from '@/types/vendor-dashboard';

const of = (path: string, business?: string) => `/v1/vendor/${path}${business ? `?business=${encodeURIComponent(business)}` : ''}`;

/** What the vendor dashboard shows, for one business or all of them. */
export const VendorDashboardService = {
  counts: (token: string, business?: string) => apiGet<OrderCounts>(of('orders/counts', business), token),
  todo: (token: string, business?: string) => apiGet<{ total: number; items: TodoItem[] }>(of('todo', business), token),
  highlights: (token: string, business?: string) => apiGet<Highlights[]>(of('highlights', business), token),
  upcoming: (token: string, business?: string) => apiGet<UpcomingItem[]>(of('upcoming', business), token),
  stock: (token: string, business?: string) => apiGet<StockAlert[]>(of('stock-alerts', business), token),
  alerts: (token: string) => apiGet<VendorAlert[]>(of('alerts'), token),
};
