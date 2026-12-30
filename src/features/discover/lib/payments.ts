import type { Href } from 'expo-router';
import { orderHref } from '@/features/invoices/lib/routes';
import { contactSupport } from '@/features/support/lib/support';
import type { Invoice } from '@/types/invoice';
import type { Payment, PaymentRefund } from '@/types/payment';

const METHOD: Record<string, string> = {
  upi: 'UPI',
  credit_card: 'Credit card',
  debit_card: 'Debit card',
  net_banking: 'Net banking',
  wallet: 'Wallet',
  pay_later: 'Pay later',
  cardless_emi: 'EMI',
};

/** "net_banking" → "Net banking"; ones we don't know read as they came. Same as the website. */
export const methodLabel = (method: string) => METHOD[method] ?? method.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Where one refund is: "Refunded", "On its way · expected by 6 Jan" or "Late · expected by 6 Jan". Same as the website. */
export function refundLine(r: PaymentRefund): string {
  if (r.status === 'done') return 'Refunded. Banks take up to 7 days to show it.';
  if (!r.expectedBy) return 'On its way';
  const by = new Date(r.expectedBy).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  return `${r.late ? 'Late' : 'On its way'} · expected by ${by}`;
}

const ORDER_TYPE: Record<Payment['module'], Invoice['order']['type']> = {
  pod: 'pod_order',
  events: 'event_order',
  coaching: 'coaching_order',
  stays: 'stay_reservation',
  turf: 'turf_booking',
  shop: 'shop_order',
  gigs: 'gig_order',
  salon: 'salon_booking',
  clinic: 'clinic_booking',
  halls: 'hall_booking',
  gym: 'gym_membership',
  grocery: 'grocery_order',
};

/** The order or booking a payment was for. */
export const paidOrderHref = (payment: Payment) => orderHref({ order: { type: ORDER_TYPE[payment.module], id: payment.order.id } as Invoice['order'] }, 'customer');

/** A help ticket that already says which payment it is about. */
export const paymentHelpHref = (payment: Payment): Href =>
  contactSupport(payment.refunds.length ? 'refunds' : 'orders', { type: 'payment', id: payment.id, label: `Payment for order #${payment.order.orderNo}` });
