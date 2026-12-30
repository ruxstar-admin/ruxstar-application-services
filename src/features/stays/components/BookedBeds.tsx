import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Typography } from '@/constants/theme';
import { Card, PriceLine, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { PersonSearch } from '@/features/team/components/PersonSearch';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { StaysService } from '@/services/stays-service';
import type { Contact } from '@/types/chat';
import type { StayReservation } from '@/types/stays';
import { roomText } from '../lib/stays';

const NONE: ReadonlySet<string> = new Set();
const COPY = {
  search: 'Who is this bed for',
  picked: 'Sharing with',
  pickedHint: 'They see the place, dates, room and bed. Not the price, and only you can change the booking.',
  taken: 'Has it',
};

function BedCard({ stay, bedId, title, canShare, onChanged }: { stay: StayReservation; bedId: string; title: string; canShare: boolean; onChanged: (s: StayReservation) => void }) {
  const token = useAuthToken();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Contact | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shared = stay.shares.find((s) => s.bedId === bedId);

  const run = async (action: () => Promise<StayReservation>) => {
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

  return (
    <Card>
      <Text style={styles.strong}>{title}</Text>
      {shared ? <Text style={styles.muted}>{`Shared with ${shared.name}${shared.username ? ` (@${shared.username})` : ''}`}</Text> : null}
      {!canShare ? null : open ? (
        <>
          <PersonSearch picked={picked} onPick={setPicked} taken={NONE} error={error ?? undefined} copy={COPY} />
          <PrimaryButton label="Share bed details" loading={busy} disabled={!picked} onPress={() => void run(() => StaysService.shareBed(token, stay.id, bedId, picked!.username))} />
          <TextLink muted label="Not now" onPress={() => setOpen(false)} />
        </>
      ) : shared ? (
        <PrimaryButton label="Stop sharing" variant="outline" loading={busy} onPress={() => void run(() => StaysService.unshareBed(token, stay.id, bedId))} />
      ) : (
        <TextLink label="Share with someone on Ruxstar" onPress={() => setOpen(true)} />
      )}
      {error && !open ? <ErrorBanner message={error} /> : null}
    </Card>
  );
}

/** Every bed of a stay, each shareable with the person it's for. Same as the website. */
export function BookedBeds({ stay, onChanged }: { stay: StayReservation; onChanged: (s: StayReservation) => void }) {
  const canShare = stay.status === 'confirmed' || stay.status === 'moved_in';
  if (!canShare && stay.guests < 2) return null;
  return (
    <>
      <Section title={stay.guests > 1 ? `Your ${stay.guests} beds` : 'Your bed'} />
      {stay.rooms.flatMap((r) =>
        r.beds.map((b) => (
          <BedCard key={b.id} stay={stay} bedId={b.id} title={r.kind === 'private' ? r.name : `${r.name} · bed ${b.label}`} canShare={canShare} onChanged={onChanged} />
        )),
      )}
    </>
  );
}

/** What each room costs, when there's more than one bed. */
export function RoomPrices({ stay }: { stay: Pick<StayReservation, 'rooms' | 'guests'> }) {
  if (stay.guests < 2) return null;
  return (
    <>
      {stay.rooms.map((r) => (
        <PriceLine key={r.id} label={roomText(r)} amount={r.items} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
});
