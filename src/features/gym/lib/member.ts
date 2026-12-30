import { paiseOf } from '@/features/events/lib/events';
import type { OfflineMemberInput, PaidBy, PlanKind } from '@/types/gym';

/** ₹5,00,000, in paise. */
const MAX_PAID = 5_00_000_00;
const PHONE = /^[6-9]\d{9}$/;

export interface MemberDraft {
  name: string;
  phone: string;
  plan: PlanKind;
  startDate: string;
  /** Rupees; blank when not noted. */
  paid: string;
  method: PaidBy;
}

export const emptyMember = (today: string): MemberDraft => ({ name: '', phone: '', plan: 'month_1', startDate: today, paid: '', method: 'cash' });

export function memberErrors(d: MemberDraft): Partial<Record<'name' | 'phone' | 'paid', string>> {
  const e: Partial<Record<'name' | 'phone' | 'paid', string>> = {};
  if (d.name.trim().length < 2) e.name = 'Their name';
  if (!PHONE.test(d.phone)) e.phone = 'A 10-digit mobile number';
  const paid = paiseOf(d.paid);
  if (d.paid.trim() && (paid === null || paid > MAX_PAID)) e.paid = 'Up to ₹5,00,000, or leave it blank';
  return e;
}

export const toMemberInput = (d: MemberDraft): OfflineMemberInput => ({
  name: d.name.trim(),
  phone: d.phone,
  plan: d.plan,
  startDate: d.startDate,
  paid: d.paid.trim() ? paiseOf(d.paid) : null,
  method: d.method,
});
