import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { DeskService, EventStaffService } from '@/services/events-service';
import type { DeskEvent, EventStaff } from '@/types/events';
import { GatesForm } from '../components/GatesForm';
import { StaffForm } from '../components/StaffForm';
import { accessLine, dayText, staffCan, timeText } from '../lib/events';
import { errorText } from '../lib/messages';

function scansLine(m: EventStaff): string | null {
  const parts = [
    m.scans.let ? `${m.scans.let} let in` : null,
    m.scans.out ? `${m.scans.out} out` : null,
    m.scans.duplicates ? `${m.scans.duplicates} repeat scans` : null,
    m.scans.refused ? `${m.scans.refused} refused` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

function Member({ member, event, onEdit, onRemoved }: { member: EventStaff; event: DeskEvent; onEdit: () => void; onRemoved: (note: string) => void }) {
  const token = useAuthToken();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gate = event.gate.gates.find((g) => g.id === member.gateId)?.name;
  const invited = member.status === 'invited';
  const scans = scansLine(member);

  const remove = async () => {
    setBusy(true);
    try {
      await EventStaffService.remove(token, event.id, member.id);
      Feedback.success();
      setAsking(false);
      onRemoved(`${member.person.name} can’t open this event any more.`);
    } catch (err) {
      Feedback.error();
      setAsking(false);
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Avatar name={member.person.name} uri={member.person.avatar ?? undefined} size={40} />
        <View style={styles.flex}>
          <Text style={styles.name}>{member.person.name}</Text>
          {member.person.username ? <Text style={styles.muted}>{`@${member.person.username}`}</Text> : null}
        </View>
        <Badge label={invited ? 'Invited' : member.dutySince ? 'On duty' : 'Off duty'} tone={invited ? 'warning' : member.dutySince ? 'success' : 'neutral'} />
      </View>
      <Text style={styles.body}>{staffCan(member.permissions)}</Text>
      <Text style={styles.muted}>{[gate ?? 'Any gate', accessLine(member.from, member.until), member.signedIn ? 'Phone connected' : null].filter(Boolean).join(' · ')}</Text>
      {scans ? <Text style={styles.muted}>{scans}</Text> : null}
      {member.needsVerification ? <Text style={styles.warn}>They must get verified before they can see guests or give refunds.</Text> : null}
      {error ? <ErrorBanner message={error} /> : null}
      {member.canChange ? (
        <View style={styles.actions}>
          <View style={styles.flex}>
            <PrimaryButton label="Change" variant="outline" onPress={onEdit} />
          </View>
          <View style={styles.flex}>
            <PrimaryButton label="Remove" variant="outline" onPress={() => setAsking(true)} />
          </View>
        </View>
      ) : null}
      <ConfirmSheet
        visible={asking}
        title={invited ? 'Take back the invite?' : `Remove ${member.person.name}?`}
        message="They can’t open this event any more. You can add them again later."
        confirmLabel={invited ? 'Take back the invite' : 'Remove them'}
        loading={busy}
        onConfirm={() => void remove()}
        onCancel={() => setAsking(false)}
      />
    </View>
  );
}

function History({ eventId }: { eventId: string }) {
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(() => EventStaffService.history(token, eventId), eventId);
  return (
    <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={2}>
      {data?.length ? (
        data.map((h) => (
          <View key={h.id} style={styles.change}>
            <Text style={styles.body}>{h.what}</Text>
            <Text style={styles.muted}>{`${h.by} · ${dayText(h.at)}, ${timeText(h.at)}`}</Text>
          </View>
        ))
      ) : (
        <Text style={styles.muted}>No changes yet.</Text>
      )}
    </AsyncBoundary>
  );
}

function Staff({ event, staff, reload }: { event: DeskEvent; staff: EventStaff[]; reload: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const taken = new Set(staff.map((m) => m.person.id));
  const done = (text: string) => {
    setNote(text);
    setOpen(null);
    reload();
  };
  return (
    <>
      <Text style={styles.muted}>People you add see only this event, and only what you tick.</Text>
      {note ? (
        <Text style={styles.note} accessibilityLiveRegion="polite">
          {note}
        </Text>
      ) : null}
      {open === 'add' ? (
        <StaffForm event={event} taken={taken} onDone={done} onClose={() => setOpen(null)} />
      ) : open === 'gates' ? (
        <GatesForm eventId={event.id} gate={event.gate} onDone={() => done('Gates saved.')} onClose={() => setOpen(null)} />
      ) : (
        <>
          <PrimaryButton label="Add staff" onPress={() => setOpen('add')} />
          {event.mine === null ? <PrimaryButton label="Gates and exits" variant="outline" onPress={() => setOpen('gates')} /> : null}
        </>
      )}
      {!staff.length && open !== 'add' ? <Text style={styles.muted}>No one yet. Add the people who will scan tickets or help at the event.</Text> : null}
      {staff.map((m) =>
        open === m.id ? (
          <StaffForm key={m.id} event={event} member={m} taken={taken} onDone={done} onClose={() => setOpen(null)} />
        ) : (
          <Member key={m.id} member={m} event={event} onEdit={() => setOpen(m.id)} onRemoved={done} />
        ),
      )}
      <TextLink muted label={open === 'history' ? 'Hide changes' : 'Who changed what'} onPress={() => setOpen(open === 'history' ? null : 'history')} />
      {open === 'history' ? <History eventId={event.id} /> : null}
    </>
  );
}

/** Who works at one event and what each person can do there: add by username, tick, and remove at any time. Same as the website. */
export function EventStaffScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(async () => {
    const [event, staff] = await Promise.all([DeskService.get(token, id), EventStaffService.list(token, id)]);
    return { event, staff };
  }, id);
  return (
    <ScreenContainer title="Event staff">
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={4}>
        {data ? <Staff event={data.event} staff={data.staff} reload={reload} /> : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1 },
  name: { ...Typography.bodyStrong, color: Brand.text },
  body: { ...Typography.body, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
  warn: { ...Typography.caption, color: Brand.warning },
  note: { ...Typography.caption, fontSize: 14, color: Brand.success },
  actions: { flexDirection: 'row', gap: Spacing.two },
  change: { gap: 2, paddingVertical: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Brand.border },
});
