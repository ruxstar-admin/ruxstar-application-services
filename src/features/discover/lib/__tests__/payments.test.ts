import type { Payment } from '@/types/payment';
import { methodLabel, paidOrderHref, paymentHelpHref, refundLine } from '../payments';

jest.mock('@/services/invoice-service', () => ({ InvoiceService: {} }));
jest.mock('@/stores/auth-store', () => ({ useAuthStore: jest.fn() }));
const payment = (module: Payment['module'], refunds: Payment['refunds'] = []) =>
  ({ id: 'o1', module, order: { id: 'o1', orderNo: 42, label: 'Things' }, refunds }) as unknown as Payment;
const refund = { amount: 100, kind: 'partial' as const, reason: null, status: 'pending' as const, at: '2026-12-30T06:00:00Z', expectedBy: '2027-01-06T06:00:00Z' };

describe('payments', () => {
  it('says how it was paid and where a refund is', () => {
    expect(methodLabel('upi')).toBe('UPI');
    expect(methodLabel('paper_money')).toBe('Paper money');
    expect(refundLine(refund)).toBe('On its way · expected by 6 Jan');
    expect(refundLine({ ...refund, late: true })).toBe('Late · expected by 6 Jan');
    expect(refundLine({ ...refund, status: 'done' })).toMatch(/^Refunded/);
  });

  it('opens the order of every kind, and support with the payment filled in', () => {
    const kinds: Payment['module'][] = ['pod', 'events', 'coaching', 'stays', 'turf', 'shop', 'gigs', 'salon', 'clinic', 'halls', 'gym', 'grocery'];
    for (const kind of kinds) expect(paidOrderHref(payment(kind))?.params).toMatchObject({ id: 'o1' });
    expect(paymentHelpHref(payment('turf', [refund]))).toEqual({
      pathname: '/(customer)/support/new',
      params: { category: 'refunds', contextType: 'payment', contextId: 'o1', contextLabel: 'Payment for order #42' },
    });
  });
});
