import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Typography } from '@/constants/theme';
import { Card } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { StaysDeskService } from '@/services/stays-service';
import type { DeskReservation, Rent } from '@/types/stays';
import { dayShort, rentText } from '../lib/stays';

/** What the tenant sees: how long their rent is paid for, and the owner's note. */
export function TenantRent({ rent }: { rent: Rent }) {
  return (
    <Card>
      <Text style={styles.strong}>{rentText(rent)}</Text>
      <Text style={styles.muted}>Pay the next month to the owner directly. You’re reminded every day in the last 7 days.</Text>
      {rent.note ? <Text style={styles.muted}>{`Note from the owner: ${rent.note}`}</Text> : null}
    </Card>
  );
}

/** For the owner and wardens: the rent date, a note for the tenant, a reminder now, and marking the next month received. */
export function DeskRent({ stay, rent, canEdit, onChanged }: { stay: DeskReservation; rent: Rent; canEdit: boolean; onChanged: (s: DeskReservation) => void }) {
  const token = useAuthToken();
  const [today] = useState(() => istDayKey(Date.now()));
  const [note, setNote] = useState(rent.note ?? '');
  const [busy, setBusy] = useState<'note' | 'remind' | 'rent' | null>(null);
  const [asking, setAsking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const run = async (what: 'note' | 'remind' | 'rent', action: () => Promise<DeskReservation>) => {
    setBusy(what);
    setFailure(null);
    try {
      onChanged(await action());
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setAsking(false);
      setBusy(null);
    }
  };
  const text = note.trim();
  const reminded = rent.remindedOn === today;

  return (
    <Card>
      <Text style={styles.strong}>{rentText(rent)}</Text>
      <Text style={styles.muted}>The tenant is reminded at 9 am every day in the last 7 days. Later rent is paid to you directly, not on Ruxstar.</Text>
      {!canEdit && rent.note ? <Text style={styles.muted}>{`Your note: ${rent.note}`}</Text> : null}
      {canEdit ? (
        <>
          <InputField
            label="Note for the tenant (optional)"
            value={note}
            onChangeText={setNote}
            maxLength={70}
            showCount
            placeholder="Like “Please pay at the front desk”"
            hint="It’s shown on their stay and added to every rent reminder."
          />
          {text !== (rent.note ?? '') ? (
            <PrimaryButton
              label="Save note"
              variant="outline"
              loading={busy === 'note'}
              disabled={!!busy}
              onPress={() => void run('note', () => withActionKey('stay-rent-note', { id: stay.id, text }, (idempotencyKey) => StaysDeskService.rentNote(token, stay.id, text || null, { idempotencyKey })))}
            />
          ) : null}
          <PrimaryButton
            label={reminded ? 'Reminder sent today' : 'Send a reminder now'}
            variant="outline"
            loading={busy === 'remind'}
            disabled={!!busy || reminded}
            onPress={() => void run('remind', () => withActionKey('stay-rent-remind', { id: stay.id, today }, (idempotencyKey) => StaysDeskService.remindRent(token, stay.id, { idempotencyKey })))}
          />
          <PrimaryButton label="Rent received" disabled={!!busy} onPress={() => setAsking(true)} />
        </>
      ) : null}
      {failure ? <ErrorBanner message={failure} /> : null}
      <ConfirmSheet
        visible={asking}
        title="Rent received for the next month?"
        message={`It will be paid until ${dayShort(rent.next)} and the tenant is told. This only keeps track; no money moves on Ruxstar.`}
        confirmLabel="Yes, rent received"
        loading={busy === 'rent'}
        onConfirm={() => void run('rent', () => withActionKey('stay-rent-received', { id: stay.id, from: rent.paidUntil }, (idempotencyKey) => StaysDeskService.receiveRent(token, stay.id, rent.paidUntil, { idempotencyKey })))}
        onCancel={() => setAsking(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
});
