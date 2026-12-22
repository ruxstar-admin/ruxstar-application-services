import { money } from '@/features/vendor/lib/pod';
import type { AccountRow, ModuleName, ModuleSettings, ModuleTester } from '@/types/admin';
import type { GstModule } from '@/types/invoice';
import type { Icon } from '../components/tiles';
import { GST_MODULE_LABEL, MODULE_LABEL } from '../labels';

export const MODULE_ICON: Record<ModuleName, Icon> = {
  pod: 'print-outline',
  events: 'ticket-outline',
  coaching: 'school-outline',
  stays: 'bed-outline',
  turf: 'football-outline',
  shop: 'storefront-outline',
  grocery: 'basket-outline',
  gigs: 'briefcase-outline',
  salon: 'cut-outline',
  clinic: 'medkit-outline',
  halls: 'business-outline',
  gym: 'barbell-outline',
  delivery: 'bicycle-outline',
  ledger: 'wallet-outline',
};

const has = (map: object, key: unknown): boolean => typeof key === 'string' && Object.prototype.hasOwnProperty.call(map, key);

export const isModuleName = (key: unknown): key is ModuleName => has(MODULE_LABEL, key);
export const isGstModule = (key: unknown): key is GstModule => has(GST_MODULE_LABEL, key);

/** Why someone found in the people search can't be added as a tester, or null when they can. Staff and admins already can use it. */
export function testerBlock(person: Pick<AccountRow, 'id' | 'roles'>, testers: readonly ModuleTester[]): string | null {
  if (testers.some((t) => t.user.id === person.id)) return 'Already a tester';
  if (person.roles.admin) return 'Admin';
  if (person.roles.ruxstarStaff) return 'Staff';
  return null;
}

/** The line above a module's testers, saying when the list matters. */
export function testersIntro(label: string, live: boolean): string {
  const who = `While ${label} is switched off, its testers and Ruxstar staff can still use it, so it can be tried on production before it opens.`;
  return live ? `${who} It's live for everyone now, so this list matters only once it's off.` : who;
}

/** One line under a module's name in the list: what it charges, and anything switched off. */
export function moduleSummary(m: ModuleSettings): string {
  if (m.delivery) return `Partners get ${money(m.delivery.riderRate.base)} a trip · offers wait ${m.delivery.offerMinutes} min`;
  if (m.payouts) return `${m.payouts.fee ? `${money(m.payouts.fee)} withdrawal fee` : 'No withdrawal fee'} · least ${money(m.payouts.minimum)}`;
  return [`${m.commissionBps / 100}% commission`, m.platformFee ? `${money(m.platformFee)} fee` : 'no fee', m.signupsOpen ? null : 'new vendors closed']
    .filter(Boolean)
    .join(' · ');
}
