import type { Href } from 'expo-router';
import { STORE_PATHS } from '@/features/store/lib/module';
import type { Found, ReviewSummary, Visits } from '@/types/vendor-dashboard';
import { vendorOrderHref } from './vendor-links';

/** "25%" of visitors bought, or null with no visitors to measure. */
export const conversionText = ({ visitors, buyers }: Pick<Visits, 'visitors' | 'buyers'>) => (visitors ? `${Math.round((buyers / visitors) * 1000) / 10}%` : null);

/** Whether visits were being counted in any of the days asked for. */
export const visitsCounted = (v: Pick<Visits, 'since' | 'to'>) => v.since !== null && v.since <= v.to;

/** "4.5 stars · 12 reviews · 3 without a reply" */
export function ratingText({ average, count, unanswered }: Pick<ReviewSummary, 'average' | 'count' | 'unanswered'>): string {
  return [`${average} stars`, count === 1 ? '1 review' : `${count} reviews`, unanswered ? `${unanswered} without a reply` : 'All replied to'].join(' · ');
}

const KIND: Record<Found['kind'], string> = { order: 'Orders', booking: 'Bookings', product: 'Products', invoice: 'Invoices' };

/** Search results under one heading per kind and business. */
export function groupFound(list: Found[]): { key: string; title: string; items: Found[] }[] {
  const groups = new Map<string, Found[]>();
  for (const f of list) {
    const key = `${f.kind}:${f.businessId}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  return [...groups].map(([key, items]) => ({ key, title: `${KIND[items[0]!.kind]} · ${items[0]!.business}`, items }));
}

export function foundHref(f: Found): Href {
  if (f.kind === 'invoice') return { pathname: '/(vendor)/invoices/[id]', params: { id: f.id } };
  if (f.kind === 'product' && (f.module === 'shop' || f.module === 'grocery')) return { pathname: STORE_PATHS[f.module].deskProduct, params: { id: f.businessId, product: f.id } };
  return vendorOrderHref(f.module, f.id, f.listingId);
}
