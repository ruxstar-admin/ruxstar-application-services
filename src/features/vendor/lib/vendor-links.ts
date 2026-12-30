import type { Href } from 'expo-router';
import { STORE_PATHS } from '@/features/store/lib/module';

/** Businesses whose sales are orders; the rest take bookings. */
export const SELLS: readonly string[] = ['pod', 'shop', 'grocery'];

/** Where a vendor opens one order or booking. Events and courses open their list of people, so they need `listingId`. */
export function vendorOrderHref(module: string | null | undefined, id: string, listingId?: string | null): Href {
  if (module === 'shop' || module === 'grocery') return { pathname: STORE_PATHS[module].deskOrder, params: { id } };
  if (module === 'gigs') return { pathname: '/(customer)/freelance/orders/[id]', params: { id } };
  if (module === 'salon' || module === 'clinic') return { pathname: '/(customer)/appointment-desk/[module]/booking/[id]', params: { module, id } };
  if (module === 'halls') return { pathname: '/(customer)/hall-desk/booking/[id]', params: { id } };
  if (module === 'gym') return { pathname: '/(customer)/gym-desk/member/[id]', params: { id } };
  if (module === 'stays') return { pathname: '/(customer)/stays-desk/order/[id]', params: { id } };
  if (module === 'turf') return { pathname: '/(customer)/ground-desk/booking/[id]', params: { id } };
  if (module === 'events' && listingId) return { pathname: '/(vendor)/events/[id]/bookings', params: { id: listingId } };
  if (module === 'coaching' && listingId) return { pathname: '/(vendor)/courses/[id]/students', params: { id: listingId } };
  return { pathname: '/(vendor)/sale/[id]', params: { id } };
}
