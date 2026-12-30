import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { Dropdown, DropdownRow } from '@/components/ui/Dropdown';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { EventStaffService } from '@/services/events-service';
import type { LiveGates, ScanKind } from '@/types/events';
import { timeText } from '../lib/events';
import { POLL_MS } from '../lib/gate';
import { errorText } from '../lib/messages';

type Tone = 'neutral' | 'success' | 'warning' | 'error';
const KIND: Record<ScanKind, { label: string; tone: Tone }> = {
  entry: { label: 'In', tone: 'success' },
  reentry: { label: 'Back in', tone: 'success' },
  exit: { label: 'Out', tone: 'neutral' },
  duplicate: { label: 'Scanned again', tone: 'warning' },
  refused: { label: 'Refused', tone: 'error' },
};
type KindFilter = 'all' | ScanKind;
const KINDS: { key: KindFilter; label: string }[] = [{ key: 'all', label: 'All scans' }, ...(Object.keys(KIND) as ScanKind[]).map((k) => ({ key: k, label: KIND[k].label }))];

function ScanRows({ eventId, kind, gateId }: { eventId: string; kind?: ScanKind; gateId?: string }) {
  const token = useAuthToken();
  const list = usePaginated((cursor) => EventStaffService.scans(token, eventId, { kind, gateId }, cursor));
  if (list.loading) return <Text style={styles.muted}>Loading…</Text>;
  if (list.error && !list.items.length) return <ErrorBanner message={errorText(list.error)} onRetry={list.refresh} />;
  if (!list.items.length) return <Text style={styles.muted}>No scans yet.</Text>;
  return (
    <>
      {list.items.map((s) => (
        <View key={s.id} style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.name}>{s.name ?? 'Unknown ticket'}</Text>
            <Text style={styles.muted}>{[timeText(s.at), s.gate, s.by, s.manual ? 'typed in' : null, s.offline ? 'offline' : null].filter(Boolean).join(' · ')}</Text>
            {s.reason ? <Text style={styles.muted}>{s.reason}</Text> : null}
          </View>
          <Badge label={KIND[s.kind].label} tone={KIND[s.kind].tone} />
        </View>
      ))}
      {list.hasMore ? <PrimaryButton label="Show more" variant="outline" loading={list.loadingMore} onPress={list.loadMore} /> : null}
    </>
  );
}

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <View style={styles.stat}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.muted}>{label}</Text>
  </View>
);

function Note({ tone, children }: { tone: string; children: string }) {
  return (
    <View style={styles.note}>
      <Ionicons name="information-circle-outline" size={20} color={tone} />
      <Text style={styles.noteText}>{children}</Text>
    </View>
  );
}

function Live({ eventId, live, stale }: { eventId: string; live: LiveGates; stale: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<KindFilter>('all');
  const [gateId, setGateId] = useState('all');
  const t = live.totals;
  return (
    <>
      <Text style={styles.muted}>{stale ? `Can’t refresh. Last updated ${timeText(live.at)}` : `Updated ${timeText(live.at)}`}</Text>
      <View style={styles.card}>
        {live.exits ? (
          <View>
            <Text style={styles.big}>{`${live.estimate ? 'About ' : ''}${t.inside} inside`}</Text>
            <Text style={styles.muted}>{`of ${t.tickets} tickets`}</Text>
          </View>
        ) : null}
        <View style={styles.stats}>
          <Stat label={live.exits ? 'First entries' : 'Came in'} value={live.exits ? t.first : `${t.first} of ${t.tickets}`} />
          {live.exits ? <Stat label="Came back" value={t.reentries} /> : null}
          {live.exits ? <Stat label="Exits" value={t.exits} /> : null}
          <Stat label="Scanned again" value={t.duplicates} />
          <Stat label="Refused" value={t.refused} />
        </View>
      </View>
      {live.estimate && live.exits ? (
        <Note tone={Brand.warning}>The number inside is an estimate: a phone is behind, a ticket was let in twice, or some exits weren’t scanned.</Note>
      ) : null}
      {live.doubles ? (
        <>
          <Note tone={Brand.error}>{`${live.doubles} ${live.doubles === 1 ? 'ticket was' : 'tickets were'} let in on two phones while offline.`}</Note>
          <TextLink label="Check them" onPress={() => router.push({ pathname: '/(customer)/gate/guests/[id]', params: { id: eventId, view: 'doubles' } })} />
        </>
      ) : null}
      {live.notOut ? <Note tone={Brand.warning}>{`The event is over and ${live.notOut} ${live.notOut === 1 ? 'person was' : 'people were'} never scanned out.`}</Note> : null}

      {live.gates.length ? <Text style={styles.section}>Gate by gate</Text> : null}
      {live.gates.map((g) => (
        <View key={g.id ?? 'none'} style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.name}>{g.name}</Text>
            <Text style={styles.body}>
              {[`${g.first} in`, live.exits ? `${g.reentries} back` : null, live.exits ? `${g.exits} out` : null, `${g.duplicates} again`, `${g.refused} refused`].filter(Boolean).join(' · ')}
            </Text>
            <Text style={styles.muted}>
              {`Staff: ${g.staff.assigned} assigned, ${g.staff.signedIn} connected, ${g.staff.onDuty} on duty${g.lastSyncAt ? ` · last heard ${timeText(g.lastSyncAt)}` : ''}`}
            </Text>
          </View>
          {g.delayed ? <Badge label="Delayed" tone="warning" /> : null}
        </View>
      ))}

      <Text style={styles.section}>Scan history</Text>
      <View style={styles.bleed}>
        <DropdownRow>
          <Dropdown title="Kind" options={KINDS} value={kind} onChange={setKind} />
          {live.gates.some((g) => g.id) ? (
            <Dropdown
              title="Gate"
              options={[{ key: 'all', label: 'All gates' }, ...live.gates.filter((g) => g.id).map((g) => ({ key: g.id!, label: g.name }))]}
              value={gateId}
              onChange={setGateId}
            />
          ) : null}
        </DropdownRow>
      </View>
      <ScanRows key={`${kind}|${gateId}`} eventId={eventId} kind={kind === 'all' ? undefined : kind} gateId={gateId === 'all' ? undefined : gateId} />
    </>
  );
}

/** How many came, left and are inside, for the whole event and gate by gate. Refreshes every 10 seconds. Same as the website. */
export function LiveGatesScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => EventStaffService.live(token, id), id);
  useFocusEffect(
    useCallback(() => {
      const timer = setInterval(reload, POLL_MS);
      return () => clearInterval(timer);
    }, [reload]),
  );
  return (
    <ScreenContainer title="Live gates">
      <AsyncBoundary loading={loading} error={data ? undefined : error} hasData={!!data} onRetry={reload} skeletonRows={4}>
        {data ? <Live eventId={id} live={data} stale={!!error} /> : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  big: { ...Typography.title, fontSize: 30, color: Brand.text },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  stat: { minWidth: 96, gap: 2 },
  statValue: { ...Typography.heading, fontSize: 20, color: Brand.text },
  section: { ...Typography.bodyStrong, color: Brand.text, marginTop: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Brand.border },
  flex: { flex: 1, gap: 2 },
  name: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  body: { ...Typography.body, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
  note: { flexDirection: 'row', gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.md, backgroundColor: Brand.surfaceAlt },
  noteText: { ...Typography.caption, fontSize: 14, color: Brand.text, flex: 1 },
  bleed: { marginHorizontal: -Spacing.three },
});
