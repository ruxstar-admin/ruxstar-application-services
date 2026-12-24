import type { WelcomeKit, WelcomeKitStatus } from '@/types/institution';
import { dayText, sentence } from './institution';

export const NOTE_MIN = 3;
export const NOTE_MAX = 500;

export const KIT_STATUS: Record<WelcomeKitStatus, { label: string; tone: 'neutral' | 'accent' | 'warning' | 'success' }> = {
  draft: { label: 'Being prepared', tone: 'neutral' },
  ready: { label: 'Waiting for you', tone: 'warning' },
  changes: { label: 'Changes asked', tone: 'accent' },
  approved: { label: 'Approved', tone: 'success' },
};

/** Where the kit stands, for its representatives. */
export function kitNotice(kit: Pick<WelcomeKit, 'status' | 'note' | 'decidedBy' | 'decidedAt'>, verified: boolean): { tone: 'info' | 'success' | 'warning'; text: string } {
  const who = kit.decidedBy?.name ?? 'A representative';
  const when = kit.decidedAt ? ` on ${dayText(kit.decidedAt)}` : '';
  switch (kit.status) {
    case 'ready':
      return verified
        ? { tone: 'warning', text: 'Look it over. Approving it posts the announcement, with the poster, in the college community as you, and tells its members.' }
        : { tone: 'info', text: 'Its verified representatives approve it or ask for changes. You can save the QR code and poster now.' };
    case 'changes':
      return { tone: 'info', text: `${sentence(`${who} asked for changes${when}`, kit.note)} Ruxstar makes them and sends it again.` };
    case 'approved':
      return { tone: 'success', text: `${who} approved it${when}, and the announcement is up in the college community.` };
    default:
      return { tone: 'info', text: 'Ruxstar is still preparing it.' };
  }
}

export const canDecide = (kit: Pick<WelcomeKit, 'status'>, verified: boolean) => verified && kit.status === 'ready';

/** Whether a note asking for changes can be sent. */
export const noteReady = (note: string) => note.trim().length >= NOTE_MIN && note.trim().length <= NOTE_MAX;
