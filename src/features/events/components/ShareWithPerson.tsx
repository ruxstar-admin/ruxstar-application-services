import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { PersonSearch } from '@/features/team/components/PersonSearch';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { EventsService } from '@/services/events-service';
import type { Contact } from '@/types/chat';
import type { TicketOrder, TicketView } from '@/types/events';
import { errorText } from '../lib/messages';

const NONE: ReadonlySet<string> = new Set();
const COPY = {
  search: 'Who is this ticket for',
  picked: 'Sharing with',
  pickedHint: 'They’re told, and the ticket shows in their account too. Only you can cancel.',
  taken: 'Has it',
};

/** Giving one ticket to someone on Ruxstar: they're told and see it in their own account. Same as the website. */
export function ShareWithPerson({ ticket, orderId, onChanged }: { ticket: TicketView; orderId: string; onChanged: (order: TicketOrder) => void }) {
  const token = useAuthToken();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Contact | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<TicketOrder>) => {
    setBusy(true);
    setError(null);
    try {
      onChanged(await action());
      Feedback.success();
      setOpen(false);
      setPicked(null);
    } catch (err) {
      Feedback.error();
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (ticket.sharedWith) {
    return (
      <View style={styles.box}>
        <Text style={styles.text}>
          {`Shared with ${ticket.sharedWith.name}${ticket.sharedWith.username ? ` (@${ticket.sharedWith.username})` : ''}. You both see it; only you can cancel.`}
        </Text>
        <PrimaryButton label="Stop sharing" variant="outline" loading={busy} onPress={() => void run(() => EventsService.unshare(token, orderId, ticket.id))} />
        {error ? <ErrorBanner message={error} /> : null}
      </View>
    );
  }
  if (!open) return <TextLink label="Share with someone on Ruxstar" onPress={() => setOpen(true)} />;
  return (
    <View style={styles.box}>
      <PersonSearch picked={picked} onPick={setPicked} taken={NONE} error={error ?? undefined} copy={COPY} />
      <PrimaryButton label="Share ticket" loading={busy} disabled={!picked} onPress={() => void run(() => EventsService.share(token, orderId, ticket.id, picked!.username))} />
      <TextLink muted label="Not now" onPress={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  text: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
});
