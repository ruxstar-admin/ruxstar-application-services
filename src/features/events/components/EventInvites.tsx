import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { DeskService, EventStaffService } from '@/services/events-service';
import type { EventInvite } from '@/types/events';
import { STAFF_PERMISSIONS, accessLine, whenLine } from '../lib/events';
import { errorText } from '../lib/messages';

function Invite({ invite, onAnswered }: { invite: EventInvite; onAnswered: (accepted: boolean) => void }) {
  const token = useAuthToken();
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const answer = async (accept: boolean) => {
    setBusy(accept ? 'accept' : 'decline');
    setError(null);
    try {
      await EventStaffService.answer(token, invite.id, accept);
      Feedback.success();
      onAnswered(accept);
    } catch (err) {
      Feedback.error();
      setError(errorText(err));
      setBusy(null);
    }
  };
  const access = accessLine(invite.from, invite.until);
  const can = STAFF_PERMISSIONS.filter((p) => invite.permissions.includes(p.key))
    .map((p) => p.label.toLowerCase())
    .join(', ');
  return (
    <View style={styles.card}>
      <Text style={styles.name}>{invite.event.title}</Text>
      <Text style={styles.muted}>{[invite.event.by, whenLine(invite.event.startsAt, invite.event.endsAt), invite.event.venueName].filter(Boolean).join(' · ')}</Text>
      <Text style={styles.body}>{`You’d be able to: ${can}`}</Text>
      {invite.gate || access ? <Text style={styles.muted}>{[invite.gate ? `Only ${invite.gate}` : null, access].filter(Boolean).join(' · ')}</Text> : null}
      {error ? <ErrorBanner message={error} /> : null}
      <View style={styles.actions}>
        <View style={styles.flex}>
          <PrimaryButton label="Decline" variant="outline" loading={busy === 'decline'} disabled={!!busy} onPress={() => void answer(false)} />
        </View>
        <View style={styles.flex}>
          <PrimaryButton label="Accept" loading={busy === 'accept'} disabled={!!busy} onPress={() => void answer(true)} />
        </View>
      </View>
    </View>
  );
}

/**
 * On the Work screen: events you're asked to help at, and the ones you already do. `empty` shows when there are none.
 * Same as the website.
 */
export function EventInvites({ empty = null }: { empty?: ReactNode }) {
  const router = useRouter();
  const token = useAuthToken();
  const [note, setNote] = useState<string | null>(null);
  const { data, error, reload } = useAsyncResource(async () => {
    const [invites, desk] = await Promise.all([EventStaffService.invites(token), DeskService.list(token)]);
    return { invites, events: desk.items.filter((e) => e.mine) };
  });
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  if (!data) return error ? empty : null;
  if (!data.invites.length && !data.events.length) return note ? <Text style={styles.note}>{note}</Text> : empty;
  return (
    <>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {data.invites.length ? (
        <>
          <Text style={styles.section}>Asked to help at an event</Text>
          {data.invites.map((invite) => (
            <Invite
              key={invite.id}
              invite={invite}
              onAnswered={(accepted) => {
                setNote(accepted ? `You’re on the staff of ${invite.event.title}.` : 'Invite declined.');
                reload();
              }}
            />
          ))}
        </>
      ) : null}
      {data.events.length ? (
        <>
          <Text style={styles.section}>Events you work at</Text>
          <View style={styles.list}>
            {data.events.map((e) => (
              <ListRow
                key={e.id}
                icon="qr-code-outline"
                title={e.title}
                subtitle={whenLine(e.startsAt, e.endsAt)}
                onPress={() => router.push({ pathname: '/(customer)/gate/[id]', params: { id: e.id } })}
              />
            ))}
          </View>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  section: { ...Typography.bodyStrong, color: Brand.text, marginTop: Spacing.three },
  note: { ...Typography.caption, fontSize: 14, color: Brand.success },
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  list: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface, paddingHorizontal: Spacing.three },
  name: { ...Typography.bodyStrong, color: Brand.text },
  body: { ...Typography.body, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
  actions: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
