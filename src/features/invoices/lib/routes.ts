import type { Invoice, InvoiceAudience } from '@/types/invoice';
import { ROLES } from '@/constants/roles';
import { InvoiceService } from '@/services/invoice-service';
import { useAuthStore } from '@/stores/auth-store';

export const INVOICE_PATH = {
  customer: '/(customer)/invoices/[id]',
  vendor: '/(vendor)/invoices/[id]',
  staff: '/(admin)/invoices/[id]',
} as const satisfies Record<InvoiceAudience, string>;

/** A business owner's documents: in the vendor portal, or under Freelancing for freelancers, who can't open the portal. */
export function useSalesInvoicePaths() {
  const vendor = useAuthStore((s) => s.roles.includes(ROLES.VENDOR));
  return vendor
    ? ({ list: '/(vendor)/invoices', one: INVOICE_PATH.vendor } as const)
    : ({ list: '/(customer)/freelance/invoices', one: '/(customer)/freelance/invoices/[id]' } as const);
}

/** Where one document opens for whoever is signed in. */
export function useInvoicePath(audience: InvoiceAudience) {
  const sales = useSalesInvoicePaths();
  return audience === 'vendor' ? sales.one : INVOICE_PATH[audience];
}

const CUSTOMER_ORDER_PATH = {
  pod_order: '/(customer)/pod/order/[id]',
  event_order: '/(customer)/events/ticket/[id]',
  coaching_order: '/(customer)/coaching/enrolment/[id]',
  turf_booking: '/(customer)/turf/booking/[id]',
  stay_reservation: '/(customer)/stays/order/[id]',
  shop_order: '/(customer)/store/order/[id]',
  gig_order: '/(customer)/gigs/order/[id]',
  gym_membership: '/(customer)/gym/membership/[id]',
  grocery_order: '/(customer)/grocery/order/[id]',
} as const satisfies Record<Exclude<Invoice['order']['type'], 'salon_booking' | 'clinic_booking' | 'hall_booking'>, string>;

/** Where "View order" goes from a document, when the viewer has an order screen for it. */
export function orderHref(invoice: Pick<Invoice, 'order'>, audience: InvoiceAudience) {
  const { type, id } = invoice.order;
  if (type === 'hall_booking') {
    if (audience === 'customer') return { pathname: '/(customer)/halls/booking/[id]', params: { id } } as const;
    if (audience === 'vendor') return { pathname: '/(customer)/hall-desk/booking/[id]', params: { id } } as const;
    return null;
  }
  if (type === 'salon_booking' || type === 'clinic_booking') {
    const module = type === 'salon_booking' ? 'salon' : 'clinic';
    if (audience === 'customer') return { pathname: '/(customer)/appointments/[module]/booking/[id]', params: { module, id } } as const;
    if (audience === 'vendor') return { pathname: '/(customer)/appointment-desk/[module]/booking/[id]', params: { module, id } } as const;
    return null;
  }
  if (audience === 'customer') {
    const pathname = CUSTOMER_ORDER_PATH[type];
    return { pathname, params: { id } } as const;
  }
  if (audience === 'vendor' && type === 'pod_order') return { pathname: '/(vendor)/sale/[id]', params: { id } } as const;
  if (audience === 'vendor' && type === 'shop_order') return { pathname: '/(customer)/store-desk/order/[id]', params: { id } } as const;
  if (audience === 'vendor' && type === 'grocery_order') return { pathname: '/(customer)/grocery-desk/order/[id]', params: { id } } as const;
  if (audience === 'vendor' && type === 'gym_membership') return { pathname: '/(customer)/gym-desk/member/[id]', params: { id } } as const;
  if (audience === 'vendor' && type === 'gig_order') return { pathname: '/(customer)/freelance/orders/[id]', params: { id } } as const;
  if (audience === 'vendor' && type === 'stay_reservation') return { pathname: '/(customer)/stays-desk/order/[id]', params: { id } } as const;
  if (audience === 'vendor' && type === 'turf_booking') return { pathname: '/(customer)/ground-desk/booking/[id]', params: { id } } as const;
  const { listingId } = invoice.order;
  if (audience === 'vendor' && type === 'event_order' && listingId) return { pathname: '/(vendor)/events/[id]/bookings', params: { id: listingId } } as const;
  if (audience === 'vendor' && type === 'coaching_order' && listingId) return { pathname: '/(vendor)/courses/[id]/students', params: { id: listingId } } as const;
  if (audience === 'staff' && type === 'gig_order') return { pathname: '/(admin)/gig-order/[id]', params: { id } } as const;
  return null;
}

/**
 * The order's other documents: Ruxstar's fee invoice, and credit notes for refunds. Businesses can't filter by order,
 * so for them this looks through their latest credit notes for ones against this invoice.
 */
export async function relatedInvoices(token: string, audience: InvoiceAudience, invoice: Invoice): Promise<Invoice[]> {
  const others = (items: Invoice[]) => items.filter((d) => d.id !== invoice.id && d.order.id === invoice.order.id);
  if (audience === 'customer') return others((await InvoiceService.list(token, audience, { orderId: invoice.order.id, limit: 50 })).items);
  if (audience === 'staff') {
    return others((await InvoiceService.list(token, audience, { orderNo: invoice.order.orderNo, business: invoice.business.id, limit: 50 })).items);
  }
  if (invoice.kind === 'credit_note' || !invoice.credited) return [];
  const notes = await InvoiceService.list(token, audience, { kind: 'credit_note', business: invoice.business.id, limit: 50 });
  return notes.items.filter((d) => d.against?.id === invoice.id);
}
