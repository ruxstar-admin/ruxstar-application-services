import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { PersonSearch } from '@/features/team/components/PersonSearch';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { IdempotentAttempt } from '@/lib/idempotency';
import { EventStaffService } from '@/services/events-service';
import type { Contact } from '@/types/chat';
import type { DeskEvent, EventStaff, StaffPermission } from '@/types/events';
import { HALF_HOURS, STAFF_PERMISSIONS, dayLabel, fromIst, istDays, istParts } from '../lib/events';
import { errorText } from '../lib/messages';

const ANY = 'any';
const COPY = { search: 'Who to add', picked: 'Adding', pickedHint: 'They get an invite and see only what you tick, for this event only.', taken: 'On the staff' };
const timeLabel = (value: string) => HALF_HOURS.find((h) => h.key === value)?.label ?? value;

interface Moment {
  day: string;
  time: string;
}
const momentOf = (iso: string | null | undefined, time: string): Moment => (iso ? istParts(iso) : { day: ANY, time });
const isoOf = (m: Moment) => (m.day === ANY ? null : fromIst(m.day, m.time));

/** Adding someone to an event, or changing what they can do: ticks, and a gate and times only if wanted. Same as the website. */
export function StaffForm({
  event,
  member,
  taken,
  onDone,
  onClose,
}: {
  event: DeskEvent;
  member?: EventStaff;
  taken: ReadonlySet<string>;
  onDone: (note: string) => void;
  onClose: () => void;
}) {
  const token = useAuthToken();
  const [picked, setPicked] = useState<Contact | null>(null);
  const [permissions, setPermissions] = useState<StaffPermission[]>(member?.permissions ?? ['scan.entry']);
  const [gateId, setGateId] = useState(member?.gateId ?? ANY);
  const [from, setFrom] = useState(() => momentOf(member?.from, istParts(event.startsAt).time));
  const [until, setUntil] = useState(() => momentOf(member?.until, istParts(event.endsAt).time));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef(new IdempotentAttempt());
  const name = member?.person.name ?? picked?.name ?? '';
  const offered = STAFF_PERMISSIONS.filter(
    (p) => (p.key !== 'scan.exit' || event.gate.exits || permissions.includes(p.key)) && (event.can.includes(p.key) || permissions.includes(p.key)),
  );
  const days = useMemo(() => {
    const last = istParts(event.endsAt).day;
    return [{ key: ANY, label: 'No limit' }, ...istDays(366).filter((d) => d.key <= last)];
  }, [event.endsAt]);

  const toggle = (key: StaffPermission, on: boolean) => {
    if (event.can.includes(key)) setPermissions((all) => (on ? [...all, key] : all.filter((p) => p !== key)));
  };

  const save = async () => {
    if (!member && !picked) return setError('Pick who to add first.');
    if (!permissions.length) return setError('Tick at least one thing they can do.');
    const access = { from: isoOf(from), until: isoOf(until) };
    if (access.from && access.until && access.until <= access.from) return setError('Their access must end after it starts.');
    setBusy(true);
    setError(null);
    const body = { permissions, gateId: gateId === ANY ? null : gateId, ...access };
    try {
      if (member) await EventStaffService.change(token, event.id, member.id, body);
      else {
        const add = { ...body, username: picked!.username };
        await EventStaffService.add(token, event.id, add, { idempotencyKey: attempt.current.keyFor(add) });
        attempt.current.settle();
      }
      Feedback.success();
      onDone(member ? `Saved what ${name} can do.` : `Invite sent to ${name}. They can start once they accept it in Work.`);
    } catch (err) {
      Feedback.error();
      attempt.current.settle(err);
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{member ? name : 'Add staff'}</Text>
      {member ? null : <PersonSearch picked={picked} onPick={setPicked} taken={taken} copy={COPY} />}
      <Text style={styles.label}>What they can do</Text>
      <View>
        {offered.map((p) => (
          <ToggleRow key={p.key} title={p.label} subtitle={p.detail} value={permissions.includes(p.key)} onValueChange={(on) => toggle(p.key, on)} />
        ))}
      </View>
      {event.gate.gates.length ? (
        <KeyedSelectField
          label="Gate (optional)"
          value={gateId}
          options={[{ key: ANY, label: 'Any gate' }, ...event.gate.gates.map((g) => ({ key: g.id, label: `Only ${g.name}` }))]}
          onChange={setGateId}
        />
      ) : null}
      {(
        [
          ['Access starts (optional)', from, setFrom],
          ['Access ends (optional)', until, setUntil],
        ] as const
      ).map(([label, value, set]) => (
        <View key={label} style={styles.pair}>
          <View style={styles.flex}>
            <KeyedSelectField label={label} value={value.day} options={days} onChange={(day) => set({ ...value, day })} fallback={dayLabel} />
          </View>
          {value.day === ANY ? null : (
            <View style={styles.flex}>
              <KeyedSelectField label="At" value={value.time} options={HALF_HOURS} onChange={(time) => set({ ...value, time })} fallback={timeLabel} />
            </View>
          )}
        </View>
      ))}
      <Text style={styles.hint}>Times are India time. With no limit, access works until the event is over or you remove them.</Text>
      {error ? <ErrorBanner message={error} /> : null}
      <PrimaryButton label={member ? 'Save' : 'Send invite'} loading={busy} onPress={() => void save()} />
      <PrimaryButton label="Cancel" variant="outline" disabled={busy} onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  title: { ...Typography.heading, fontSize: 18, color: Brand.text },
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  hint: { ...Typography.caption, color: Brand.textMuted },
  pair: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
