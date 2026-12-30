import type { Href } from 'expo-router';
import { STORE_PATHS } from '@/features/store/lib/module';
import type { Business } from '@/types/business';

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

type Listed = Pick<Business, 'id' | 'name' | 'module' | 'status' | 'suspension'>;
export interface BusinessLink {
  label: string;
  href: Href;
}

/** The two things a vendor opens most for a business: what it sells, and its orders or bookings. On hold, only the orders. Same as the website. */
export function businessLinks({ id, module, suspension }: Pick<Listed, 'id' | 'module' | 'suspension'>): BusinessLink[] {
  const params = { id };
  const [sells, orders] = ((): [BusinessLink, BusinessLink] => {
    switch (module) {
      case 'shop':
      case 'grocery':
        return [
          { label: 'Products', href: { pathname: STORE_PATHS[module].deskProducts, params } },
          { label: 'Orders', href: { pathname: STORE_PATHS[module].deskStore, params } },
        ];
      case 'events':
        return [{ label: 'Events', href: { pathname: '/(vendor)/businesses/[id]/events', params } }, { label: 'Scan tickets', href: '/(customer)/gate' }];
      case 'coaching':
        return [{ label: 'Courses', href: { pathname: '/(vendor)/businesses/[id]/courses', params } }, { label: 'Classes', href: '/(customer)/teach' }];
      case 'turf':
        return [{ label: 'Grounds', href: { pathname: '/(vendor)/businesses/[id]/grounds', params } }, { label: 'Bookings', href: '/(customer)/ground-desk' }];
      case 'stays':
        return [{ label: 'Rooms', href: { pathname: '/(vendor)/businesses/[id]/properties', params } }, { label: 'Bed map', href: '/(customer)/stays-desk' }];
      case 'salon':
      case 'clinic':
        return [
          { label: 'Services', href: { pathname: '/(vendor)/businesses/[id]/places/[module]', params: { id, module } } },
          { label: 'Bookings', href: { pathname: '/(customer)/appointment-desk/[module]', params: { module } } },
        ];
      case 'halls':
        return [{ label: 'Halls', href: { pathname: '/(vendor)/businesses/[id]/venues', params } }, { label: 'Bookings', href: '/(customer)/hall-desk' }];
      case 'gym':
        return [{ label: 'Plans', href: { pathname: '/(vendor)/businesses/[id]/gyms', params } }, { label: 'Members', href: '/(customer)/gym-desk' }];
      case 'gigs':
        return [{ label: 'Gigs', href: '/(customer)/freelance' }, { label: 'Orders', href: '/(customer)/freelance/orders' }];
      default:
        return [{ label: 'Products', href: { pathname: '/(vendor)/businesses/[id]/products', params } }, { label: 'Orders', href: ALL_ORDERS }];
    }
  })();
  return suspension ? [orders] : [sells, orders];
}

/** Print orders share one list, so it has to be opened on the shop. */
export const ALL_ORDERS = '/(vendor)/(tabs)/sales';

/** The rest, under More. */
export function moreBusinessLinks({ id, name, module, status, suspension }: Listed): BusinessLink[] {
  const params = { id };
  return [
    ...(module === 'pod' && !suspension ? [{ label: 'Prices', href: { pathname: '/(vendor)/businesses/[id]/prices', params } } as const] : []),
    ...(module !== 'gigs' && !suspension ? [{ label: 'Team', href: { pathname: '/(vendor)/businesses/[id]/team', params } } as const] : []),
    ...(module !== 'gigs' && status === 'live' ? [{ label: 'Reviews', href: { pathname: '/(vendor)/businesses/[id]/reviews', params } } as const] : []),
    { label: 'GST invoices', href: { pathname: '/(vendor)/invoices', params: { business: id, label: name } } },
    { label: 'Activity', href: { pathname: '/(vendor)/businesses/[id]/activity', params } },
  ];
}
