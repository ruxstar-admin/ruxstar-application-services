import { money, paiseOf } from '@/features/vendor/lib/pod';
import type { ClubBudget, ClubMoney } from '@/types/community';

export const MONEY_KINDS: { key: ClubMoney['kind']; label: string }[] = [
  { key: 'spent', label: 'Money spent' },
  { key: 'budget', label: 'Add to budget' },
];
export const NOTE_MAX = 120;

/** What is left of a club's budget, or how far over it is. */
export const leftLine = (b: Pick<ClubBudget, 'left'>) => ({ label: b.left < 0 ? 'Over the budget' : 'Left', amount: money(Math.abs(b.left)) });

/** "+₹5,000" for money given, "−₹200" for money spent. */
export const moneyLine = (m: Pick<ClubMoney, 'kind' | 'amount'>) => `${m.kind === 'budget' ? '+' : '−'}${money(m.amount)}`;

/** What to send for a line, or null until it has at least ₹1 and says what it is for. */
export function moneyBody(kind: ClubMoney['kind'], amount: string, note: string): Pick<ClubMoney, 'kind' | 'amount' | 'note'> | null {
  const paise = paiseOf(amount);
  const text = note.trim();
  return paise !== null && paise >= 100 && text.length >= 3 ? { kind, amount: paise, note: text } : null;
}
