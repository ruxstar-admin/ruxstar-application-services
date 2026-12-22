import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DateStrip } from '@/components/booking';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ReasonSheet } from '@/components/ui/ReasonSheet';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { deskCan } from '@/features/turf/lib/turf';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { HallDeskService } from '@/services/hall-service';
import type { AcceptVisitInput, HallVisit, VisitsView } from '@/types/halls';
import { VisitCard } from '../components/VisitCard';
import { END_CLOCKS, START_CLOCKS } from '../lib/forms';
import { visitWhen } from '../lib/halls';

const VIEWS = [
  { key: 'open', label: 'Open' },
  { key: 'all', label: 'All' },
] as const;
const FROM = START_CLOCKS.filter((c) => c.key >= '08:00' && c.key <= '20:45');
const TO = END_CLOCKS.filter((c) => c.key >= '08:15' && c.key <= '21:00');
const DAYS = 30;

function AcceptSheet({ visit, onClose, onDone }: { visit: HallVisit | null; onClose: () => void; onDone: () => void }) {
  const token = useAuthToken();
  const [last, setLast] = useState<HallVisit | null>(visit);
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  if (visit && visit !== last) {
    setLast(visit);
    setMoving(false);
    setDate(visit.asked.date);
    setFrom(visit.asked.from);
    setTo(visit.asked.to);
    setNote('');
    setFailure(null);
  }
  const shown = visit ?? last;
  if (!shown) return null;
  const badTime = moving && to <= from;

  const accept = async () => {
    setBusy(true);
    setFailure(null);
    const body: AcceptVisitInput = { ...(moving ? { date, from, to } : {}), ...(note.trim() ? { note: note.trim() } : {}) };
    try {
      await withActionKey('hall-visit-accept', { id: shown.id, body }, (idempotencyKey) => HallDeskService.acceptVisit(token, shown.id, body, { idempotencyKey }));
      Feedback.success();
      onDone();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={!!visit} onClose={onClose} title="Accept the visit">
      <Text style={styles.text}>{`${shown.customer.name} asked for ${visitWhen(shown.asked.date, shown.asked.from, shown.asked.to)}.`}</Text>
      <ToggleRow title="Suggest another time" subtitle="They’re told the time you pick." value={moving} onValueChange={setMoving} />
      {moving ? (
        <>
          <View style={styles.bleed}>
            <DateStrip value={date} onChange={setDate} count={DAYS} />
          </View>
          <View style={styles.row}>
            <View style={styles.flex}>
              <KeyedSelectField label="From" value={from} options={FROM} onChange={setFrom} />
            </View>
            <View style={styles.flex}>
              <KeyedSelectField label="To" value={to} options={TO} onChange={setTo} error={badTime ? 'End it after it starts.' : undefined} />
            </View>
          </View>
        </>
      ) : null}
      <InputField label="Note (optional)" value={note} onChangeText={setNote} maxLength={300} placeholder="Like “Ask for Ravi at the front desk”" />
      {failure ? <ErrorBanner message={failure} /> : null}
      <PrimaryButton label="Accept" loading={busy} disabled={badTime} onPress={() => void accept()} />
    </BottomSheet>
  );
}

function List({ venueId, view, canAnswer }: { venueId: string; view: VisitsView; canAnswer: boolean }) {
  const token = useAuthToken();
  const list = usePaginated((cursor) => HallDeskService.visits(token, venueId, view, cursor));
  useRefetchOnFocus(list.refresh);
  const [accepting, setAccepting] = useState<HallVisit | null>(null);
  const [declining, setDeclining] = useState<HallVisit | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [now] = useState(Date.now);
  const today = istDayKey(now);

  const decline = async (note: string) => {
    const visit = declining;
    if (!visit) return;
    setBusy(true);
    setFailure(null);
    try {
      const updated = await withActionKey('hall-visit-decline', { id: visit.id, note }, (idempotencyKey) => HallDeskService.declineVisit(token, visit.id, note, { idempotencyKey }));
      Feedback.success();
      list.setItems((items) => items.map((v) => (v.id === updated.id ? updated : v)));
      setDeclining(null);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (list.loading) {
    return (
      <View style={styles.skeletons}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={110} radius={18} />
        ))}
      </View>
    );
  }
  if (list.error && !list.items.length) return <EmptyState icon="cloud-offline-outline" title="Could not load the site visits" actionLabel="Try again" onAction={list.retry} />;
  return (
    <>
      <FlatList
        data={list.items}
        keyExtractor={(v) => v.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        ListEmptyComponent={
          <EmptyState
            icon="walk-outline"
            title={view === 'open' ? 'No visits waiting' : 'No site visits yet'}
            message="Customers can ask to see the venue before they book. Their requests show up here."
          />
        }
        renderItem={({ item }) => {
          const open = item.status === 'requested' || (item.status === 'accepted' && item.date >= today);
          return (
            <VisitCard visit={item} viewer="desk">
              <TextLink label={`Call ${item.customer.phone}`} onPress={() => Linking.openURL(`tel:${item.customer.phone}`)} />
              {canAnswer && open ? (
                <View style={styles.actions}>
                  {item.status === 'requested' ? (
                    <View style={styles.flex}>
                      <PrimaryButton label="Accept" onPress={() => setAccepting(item)} />
                    </View>
                  ) : null}
                  <View style={styles.flex}>
                    <PrimaryButton label={item.status === 'accepted' ? 'Call it off' : 'Decline'} variant="outline" onPress={() => setDeclining(item)} />
                  </View>
                </View>
              ) : null}
            </VisitCard>
          );
        }}
      />
      <AcceptSheet
        visit={accepting}
        onClose={() => setAccepting(null)}
        onDone={() => {
          setAccepting(null);
          list.refresh();
        }}
      />
      <ReasonSheet
        visible={!!declining}
        title={declining?.status === 'accepted' ? 'Call off this visit?' : 'Decline this visit?'}
        message={declining ? `${declining.customer.name} sees your note.` : undefined}
        prompt="Tell them why"
        placeholder="Like “The hall is booked that evening; any morning works”"
        confirmLabel={declining?.status === 'accepted' ? 'Call it off' : 'Decline'}
        loading={busy}
        failure={failure}
        onConfirm={(note) => void decline(note)}
        onCancel={() => setDeclining(null)}
      />
    </>
  );
}

/** Site visit requests for a venue's desk: accept at the time asked or another, or decline with a note. */
export function DeskVisitsScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [view, setView] = useState<VisitsView>('open');
  const venues = useAsyncResource(() => HallDeskService.venues(token), 'hall-desk');
  const reloadVenues = venues.reload;
  useRefetchOnFocus(useCallback(() => reloadVenues(), [reloadVenues]));
  const venue = venues.data?.find((v) => v.id === id) ?? null;
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Site visits" onBack={() => router.back()} />
        <SegmentedTabs options={VIEWS} value={view} onChange={setView} />
      </View>
      <List key={view} venueId={id} view={view} canAnswer={deskCan(venue, 'halls.visits')} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { gap: Spacing.three, paddingHorizontal: Spacing.three },
  footer: { paddingVertical: Spacing.three },
  bleed: { marginHorizontal: -Spacing.three },
  text: { ...Typography.body, fontSize: 15, color: Brand.text },
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.one },
});
