import { apiGet } from '@/lib/api-client';
import type { Customers, Demand, Earnings, Found, Highlights, OrderCounts, ReviewSummary, StockAlert, TodoItem, UpcomingItem, VendorAlert, Visits } from '@/types/vendor-dashboard';

const of = (path: string, business?: string) => `/v1/vendor/${path}${business ? `?business=${encodeURIComponent(business)}` : ''}`;

/** What the vendor dashboard shows, for one business or all of them. */
export const VendorDashboardService = {
  counts: (token: string, business?: string) => apiGet<OrderCounts>(of('orders/counts', business), token),
  todo: (token: string, business?: string) => apiGet<{ total: number; items: TodoItem[] }>(of('todo', business), token),
  highlights: (token: string, business?: string) => apiGet<Highlights[]>(of('highlights', business), token),
  upcoming: (token: string, business?: string) => apiGet<UpcomingItem[]>(of('upcoming', business), token),
  stock: (token: string, business?: string) => apiGet<StockAlert[]>(of('stock-alerts', business), token),
  earnings: (token: string, days: { from?: string; to?: string }, business?: string) => {
    const query = Object.entries({ business, ...days }).flatMap(([k, v]) => (v ? [`${k}=${encodeURIComponent(v)}`] : []));
    return apiGet<Earnings>(`/v1/vendor/earnings?${query.join('&')}`, token);
  },
  reviews: (token: string, business?: string) => apiGet<ReviewSummary>(of('reviews/summary', business), token),
  customers: (token: string, days: { from?: string; to?: string }, business?: string) => apiGet<Customers>('/v1/vendor/customers', token, { ...days, business }),
  visits: (token: string, days: { from?: string; to?: string }, business?: string) => apiGet<Visits>('/v1/vendor/visits', token, { ...days, business }),
  demand: (token: string, business?: string) => apiGet<Demand>(of('demand', business), token),
  search: (token: string, q: string, business?: string) => apiGet<Found[]>('/v1/vendor/search', token, { q, business }),
  alerts: (token: string) => apiGet<VendorAlert[]>(of('alerts'), token),
};
