import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Legend } from '@/components/booking';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { deskCan } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { dayLong, istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { HallDeskService } from '@/services/hall-service';
import type { DeskHallMonth, DeskVenue, HallSession } from '@/types/halls';
import { HalvesCell, MonthGrid, MonthHeader } from '../components/MonthGrid';
import { blockable, bookingsOn, halfLook, halfText, shiftMonth, thisMonth, totalsText, unblockable, type DeskDay } from '../lib/calendar';
import { BOOKING_STATUS, SESSION_NAME, sessionText } from '../lib/halls';

/** How far the desk pages back and ahead from this month. */
const MONTHS_BACK = 12;
const MONTHS_AHEAD = 24;

type Icon = keyof typeof Ionicons.glyphMap;

function Row({ icon, title, subtitle, onPress }: { icon: Icon; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={22} color={Brand.primarySoft} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.small}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Brand.textFaint} />
    </Pressable>
  );
}

function DaySheet({ venue, hall, day, today, onClose, onDone }: { venue: DeskVenue; hall: DeskHallMonth; day: DeskDay | null; today: string; onClose: () => void; onDone: () => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [last, setLast] = useState<DeskDay | null>(day);
  if (day && day !== last) {
    setLast(day);
    setNote('');
    setFailure(null);
  }
  const shown = day ?? last;
  if (!shown) return null;
  const past = shown.date < today;
  const canBlock = deskCan(venue, 'halls.block') && !past;
  const toBlock = canBlock ? blockable(hall, shown) : [];
  const toUnblock = canBlock ? unblockable(shown) : [];
  const bookings = bookingsOn(shown);
  const blockNote = shown.am.state === 'blocked' ? shown.am : shown.pm.state === 'blocked' ? shown.pm : null;

  const run = async (name: string, action: () => Promise<unknown>) => {
    setBusy(name);
    setFailure(null);
    try {
      await action();
      Feedback.success();
      onDone();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const block = (session: HallSession) =>
    run(`block-${session}`, () =>
      withActionKey('hall-block', { hall: hall.id, date: shown.date, session, note: note.trim() }, (idempotencyKey) =>
        HallDeskService.block(token, { hallId: hall.id, date: shown.date, session, ...(note.trim() ? { note: note.trim() } : {}) }, { idempotencyKey }),
      ),
    );
  const unblock = (session: HallSession) =>
    run(`unblock-${session}`, () =>
      withActionKey('hall-unblock', { hall: hall.id, date: shown.date, session }, (idempotencyKey) =>
        HallDeskService.unblock(token, { hallId: hall.id, date: shown.date, session }, { idempotencyKey }),
      ),
    );

  return (
    <BottomSheet visible={!!day} onClose={onClose} title={dayLong(shown.date)}>
      <Text style={styles.small}>{hall.name}</Text>
      <View style={styles.halves}>
        <Text style={styles.text}>{`Morning: ${halfText(shown.am)}`}</Text>
        <Text style={styles.text}>{`Evening: ${halfText(shown.pm)}`}</Text>
        {blockNote?.by ? <Text style={styles.small}>{`Blocked by ${blockNote.by}`}</Text> : null}
      </View>
      {shown.am.state === 'held' || shown.pm.state === 'held' ? <Text style={styles.small}>A customer is paying now. The date frees up if they don’t pay in time.</Text> : null}

      {bookings.map((b) => (
        <View key={b.id} style={styles.booking}>
          <View style={styles.sheetLine}>
            <Text style={styles.rowTitle}>{`#${b.orderNo} ${b.customerName}`}</Text>
            <Badge label={BOOKING_STATUS[b.status].label} tone={BOOKING_STATUS[b.status].tone} />
          </View>
          <Text style={styles.small}>
            {[b.guests ? `${b.guests} guests` : null, b.due ? `${money(b.due)} still to pay` : 'Paid in full', b.overdue ? 'balance overdue' : null].filter(Boolean).join(' · ')}
          </Text>
          {deskCan(venue, 'halls.bookings') ? (
            <TextLink
              label="See the booking"
              onPress={() => {
                onClose();
                router.push({ pathname: '/(customer)/hall-desk/booking/[id]', params: { id: b.id } });
              }}
            />
          ) : null}
        </View>
      ))}

      {toUnblock.length ? (
        <View style={styles.actions}>
          {toUnblock.map((s) => (
            <PrimaryButton key={s} label={`Unblock ${SESSION_NAME[s].toLowerCase()}`} variant="outline" loading={busy === `unblock-${s}`} onPress={() => void unblock(s)} />
          ))}
        </View>
      ) : null}

      {toBlock.length ? (
        <View style={styles.actions}>
          <InputField label="Note (optional)" value={note} onChangeText={setNote} maxLength={200} placeholder="Like “Booked offline” or “Maintenance”" />
          {toBlock.map((s) => {
            const session = hall.sessions.find((x) => x.session === s)!;
            return <PrimaryButton key={s} label={`Block ${sessionText(session).toLowerCase()}`} loading={busy === `block-${s}`} onPress={() => void block(s)} />;
          })}
          <Text style={styles.small}>Nobody can book a blocked session until you unblock it. A full day blocks both halves.</Text>
        </View>
      ) : past ? (
        <Text style={styles.small}>This day has gone.</Text>
      ) : !bookings.length && !toUnblock.length && !deskCan(venue, 'halls.block') ? (
        <Text style={styles.small}>Customers can book it in the app.</Text>
      ) : null}
      {failure ? <ErrorBanner message={failure} /> : null}
    </BottomSheet>
  );
}

function Calendar({ venue }: { venue: DeskVenue }) {
  const router = useRouter();
  const token = useAuthToken();
  const [now] = useState(Date.now);
  const today = istDayKey(now);
  const current = thisMonth(now);
  const [month, setMonth] = useState(current);
  const [hallId, setHallId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const canSee = deskCan(venue, 'halls.bookings');
  const { data, error, reload } = useAsyncResource(
    () => (canSee ? HallDeskService.calendar(token, venue.id, month) : Promise.resolve(null)),
    `${venue.id}|${month}|${canSee}`,
  );
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  const calendar = data?.month === month ? data : null;
  const hall = calendar?.halls.find((h) => h.id === hallId) ?? calendar?.halls[0] ?? null;
  const day = hall && picked ? (hall.days.find((d) => d.date === picked) ?? null) : null;

  return (
    <ScreenContainer title={venue.name}>
      {venue.status === 'draft' ? <Notice tone="warning" text="This venue is a draft. Customers can book once it’s published." /> : null}
      {venue.status === 'removed' ? <Notice tone="error" text="Ruxstar took this venue down. Customers can’t book it." /> : null}

      {canSee ? (
        <>
          <MonthHeader
            month={month}
            canPrev={month > shiftMonth(current, -MONTHS_BACK)}
            canNext={month < shiftMonth(current, MONTHS_AHEAD)}
            onShift={(n) => {
              setMonth((m) => shiftMonth(m, n));
              setPicked(null);
            }}
          />
          {calendar ? (
            <>
              <View style={styles.sheetLine}>
                <Text style={styles.totals}>{totalsText(calendar.totals)}</Text>
                <TextLink label="Refresh" onPress={reload} />
              </View>
              {calendar.halls.length > 1 ? (
                <View style={styles.bleed}>
                  <ChoiceChips options={calendar.halls.map((h) => ({ key: h.id, label: h.name }))} value={hall?.id ?? ''} onChange={setHallId} secondary />
                </View>
              ) : null}
              {hall ? (
                <>
                  {hall.status === 'paused' ? <Text style={styles.small}>This hall is paused, so customers can’t book it.</Text> : null}
                  <MonthGrid
                    month={month}
                    renderDay={(date) => {
                      const d = hall.days.find((x) => x.date === date);
                      if (!d) return null;
                      const past = date < today;
                      return (
                        <HalvesCell
                          day={date}
                          am={halfLook(d.am, past)}
                          pm={halfLook(d.pm, past)}
                          picked={picked === date}
                          note={`morning ${halfText(d.am)}, evening ${halfText(d.pm)}`}
                          onPress={() => setPicked(date)}
                        />
                      );
                    }}
                  />
                  <Text style={styles.small}>Each day shows the morning on top and the evening below.</Text>
                  <Legend items={['free', 'booked', 'held', 'blocked']} />
                </>
              ) : (
                <EmptyState icon="easel-outline" title="No halls yet" message="Halls the owner adds show up here." />
              )}
            </>
          ) : error ? (
            <ErrorBanner message={errorText(error)} onRetry={reload} />
          ) : (
            <View style={styles.skeletons}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} height={44} radius={10} />
              ))}
            </View>
          )}
        </>
      ) : (
        <Notice text="The owner hasn’t given you the hall bookings permission, so the calendar is hidden." />
      )}

      <Section title="More" />
      <View style={styles.rows}>
        {canSee ? (
          <Row icon="receipt-outline" title="Bookings" subtitle="Upcoming and past, with each customer" onPress={() => router.push({ pathname: '/(customer)/hall-desk/[id]/bookings', params: { id: venue.id } })} />
        ) : null}
        {deskCan(venue, 'halls.visits') ? (
          <Row icon="walk-outline" title="Site visits" subtitle="Customers asking to see the venue" onPress={() => router.push({ pathname: '/(customer)/hall-desk/[id]/visits', params: { id: venue.id } })} />
        ) : null}
      </View>

      {hall ? (
        <DaySheet
          venue={venue}
          hall={hall}
          day={day}
          today={today}
          onClose={() => setPicked(null)}
          onDone={() => {
            setPicked(null);
            reload();
          }}
        />
      ) : null}
    </ScreenContainer>
  );
}

/** A venue's month: each hall's mornings and evenings, tap a day to see its bookings, or block and unblock sessions. */
export function VenueCalendarScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => HallDeskService.venues(token), 'hall-desk');
  const venue = data?.find((v) => v.id === id);
  if (venue) return <Calendar venue={venue} />;
  return (
    <ScreenContainer title="Calendar">
      {data ? (
        <EmptyState icon="lock-closed-outline" title="You can’t open this calendar" message="The venue isn’t yours, or the owner hasn’t given you hall permissions." />
      ) : (
        <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={4}>
          {null}
        </AsyncBoundary>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  bleed: { marginHorizontal: -Spacing.three },
  text: { ...Typography.body, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  totals: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text, flex: 1 },
  sheetLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  halves: { gap: 2 },
  booking: { gap: 4, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border },
  actions: { gap: Spacing.two },
  skeletons: { gap: Spacing.one },
  rows: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  rowIcon: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(180,92,242,0.14)' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text, flexShrink: 1 },
});
