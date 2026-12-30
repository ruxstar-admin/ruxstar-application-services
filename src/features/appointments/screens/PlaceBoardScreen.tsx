import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DateStrip, Legend, VendorBoard } from '@/components/booking';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ReasonSheet } from '@/components/ui/ReasonSheet';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { arrivalChoices, BOOKING_STATUS, deskCan, slotWhen } from '@/features/turf/lib/turf';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { boardKey, type BoardColumn, type BoardRow } from '@/lib/booking/board';
import { istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { appointmentDeskOf } from '@/services/appointment-service';
import type { ApptModule, DeskPlace } from '@/types/appointments';
import { WORDS, durationText, patientText } from '../lib/appointments';
import { blockLengths, boardLegend, boardModel, closedText, emptyDayText, freeMinutes, personOfRow, totalsText, type BoardHit } from '../lib/board';

/** Days the board looks ahead, like the booking page. */
const BOARD_DAYS = 31;
const STEP_MINUTES = 15;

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

type Picked = BoardHit & {
  /** When the sheet opened, for which arrival marks are allowed. */
  at: number;
};

function TimeSheet({ module, place, picked, onClose, onDone }: { module: ApptModule; place: DeskPlace; picked: Picked | null; onClose: () => void; onDone: () => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const api = appointmentDeskOf(module);
  const [note, setNote] = useState('');
  const [length, setLength] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [last, setLast] = useState<Picked | null>(picked);
  if (picked && picked !== last) {
    setLast(picked);
    setNote('');
    setLength('');
    setFailure(null);
  }
  const shown = picked ?? last;

  const run = async (name: string, action: () => Promise<unknown>) => {
    setBusy(name);
    setFailure(null);
    try {
      await action();
      Feedback.success();
      setCancelling(false);
      onDone();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  if (!shown) return null;
  const { staff } = shown;
  const booking = shown.kind === 'booking' ? shown.booking : null;
  const block = shown.kind === 'block' ? shown.block : null;
  const free = shown.kind === 'free' ? shown : null;
  const held = booking?.status === 'awaiting_payment';
  const choices = booking ? arrivalChoices({ startAt: booking.startAt, endAt: booking.endAt, status: booking.status === 'confirmed' ? 'booked' : 'cancelled' }, shown.at) : null;
  const canBlock = deskCan(place, `${module}.block`);
  const lengths = free && !free.past ? blockLengths(freeMinutes(staff, free.startAt)) : [];
  const minutes = Number(length) || lengths[0] || STEP_MINUTES;
  const freeEnd = free ? new Date(Date.parse(free.startAt) + minutes * 60_000).toISOString() : '';
  const title = booking ? (booking.patient?.name ?? booking.customerName) : block ? 'Blocked' : free?.past ? 'Gone' : 'Free';
  const when = booking ? slotWhen(booking.startAt, booking.endAt) : block ? slotWhen(block.startAt, block.endAt) : free ? slotWhen(free.startAt, freeEnd) : '';

  return (
    <>
      <BottomSheet visible={!!picked && !cancelling} onClose={onClose} title={title}>
        <Text style={styles.text}>{`${staff.name} · ${when}`}</Text>
        {booking ? (
          <>
            <View style={styles.sheetLine}>
              <Text style={styles.small}>{`Appointment #${booking.orderNo}`}</Text>
              <Badge label={held ? 'Paying now' : BOOKING_STATUS[booking.status].label} tone={held ? 'warning' : BOOKING_STATUS[booking.status].tone} />
            </View>
            <Text style={styles.text}>{booking.services.join(', ')}</Text>
            {booking.patient ? <Text style={styles.small}>{`${patientText(booking.patient)} · booked by ${booking.customerName}`}</Text> : null}
            {held ? <Text style={styles.small}>They’re paying now. The time frees up if they don’t pay in time.</Text> : null}
            {booking.arrival ? <Text style={styles.text}>{booking.arrival === 'arrived' ? 'Marked as arrived' : 'Marked as a no-show'}</Text> : null}
            {booking.customerPhone ? <TextLink label={`Call ${booking.customerPhone}`} onPress={() => Linking.openURL(`tel:${booking.customerPhone}`)} /> : null}
            {deskCan(place, `${module}.arrivals`) && choices && (choices.arrived || choices.noShow) ? (
              <View style={styles.pair}>
                <View style={styles.half}>
                  <PrimaryButton
                    label="Arrived"
                    variant={booking.arrival === 'arrived' ? 'primary' : 'outline'}
                    disabled={!choices.arrived || booking.arrival === 'arrived'}
                    loading={busy === 'arrived'}
                    onPress={() => run('arrived', () => withActionKey(`${module}-arrived`, booking.id, (idempotencyKey) => api.arrival(token, booking.id, 'arrived', { idempotencyKey })))}
                  />
                </View>
                <View style={styles.half}>
                  <PrimaryButton
                    label="No-show"
                    variant={booking.arrival === 'no_show' ? 'primary' : 'outline'}
                    disabled={!choices.noShow || booking.arrival === 'no_show'}
                    loading={busy === 'no_show'}
                    onPress={() => run('no_show', () => withActionKey(`${module}-no-show`, booking.id, (idempotencyKey) => api.arrival(token, booking.id, 'no_show', { idempotencyKey })))}
                  />
                </View>
              </View>
            ) : null}
            {booking.status === 'confirmed' ? (
              <PrimaryButton
                label="See the appointment"
                variant="outline"
                onPress={() => {
                  onClose();
                  router.push({ pathname: '/(customer)/appointment-desk/[module]/booking/[id]', params: { module, id: booking.id } });
                }}
              />
            ) : null}
            {booking.status === 'confirmed' && Date.parse(booking.endAt) > shown.at && deskCan(place, `${module}.cancel`) ? (
              <TextLink muted label="Cancel the appointment, refund in full" onPress={() => setCancelling(true)} />
            ) : null}
          </>
        ) : block ? (
          <>
            <Text style={styles.text}>{block.note || 'No note'}</Text>
            {block.by ? <Text style={styles.small}>{`Blocked by ${block.by}`}</Text> : null}
            {canBlock && Date.parse(block.endAt) > shown.at ? (
              <PrimaryButton
                label="Unblock"
                loading={busy === 'unblock'}
                onPress={() =>
                  run('unblock', () =>
                    withActionKey(`${module}-unblock`, { staff: staff.id, from: block.startAt, to: block.endAt }, (idempotencyKey) =>
                      api.unblock(token, { staffId: staff.id, startAt: block.startAt, endAt: block.endAt }, { idempotencyKey }),
                    ),
                  )
                }
              />
            ) : null}
          </>
        ) : free?.past ? (
          <Text style={styles.small}>This time has gone.</Text>
        ) : free ? (
          <>
            {staff.status === 'paused' ? <Text style={styles.small}>{`${staff.name} is paused, so ${words.customer}s can’t book them.`}</Text> : null}
            {canBlock && lengths.length ? (
              <>
                <Text style={styles.label}>Block for</Text>
                <View style={styles.bleed}>
                  <ChoiceChips options={lengths.map((m) => ({ key: String(m), label: durationText(m) }))} value={String(minutes)} onChange={setLength} secondary />
                </View>
                <InputField label="Note (optional)" value={note} onChangeText={setNote} maxLength={120} placeholder="Like “Lunch” or “Booked by phone, Ravi”" />
                <PrimaryButton
                  label={`Block ${durationText(minutes)}`}
                  loading={busy === 'block'}
                  onPress={() => {
                    const body = { staffId: staff.id, startAt: free.startAt, endAt: freeEnd, ...(note.trim() ? { note: note.trim() } : {}) };
                    void run('block', () => withActionKey(`${module}-block`, body, (idempotencyKey) => api.block(token, body, { idempotencyKey })));
                  }}
                />
                <Text style={styles.small}>{`Nobody can book ${staff.name} then until you unblock it.`}</Text>
              </>
            ) : (
              <Text style={styles.small}>{`${words.Customer}s can book it in the app.`}</Text>
            )}
          </>
        ) : null}
        {failure ? <ErrorBanner message={failure} /> : null}
      </BottomSheet>
      {booking ? (
        <ReasonSheet
          visible={cancelling && !!picked}
          title="Cancel this appointment?"
          message={`${booking.customerName} gets back everything they paid, and sees your reason.`}
          prompt="Why are you cancelling?"
          placeholder={module === 'clinic' ? 'Like “The doctor is called away for an emergency”' : 'Like “The stylist is unwell today”'}
          confirmLabel="Cancel and refund"
          loading={busy === 'cancel'}
          failure={failure}
          onConfirm={(reason) => run('cancel', () => withActionKey(`${module}-desk-cancel`, { id: booking.id, reason }, (idempotencyKey) => api.cancel(token, booking.id, reason, { idempotencyKey })))}
          onCancel={() => setCancelling(false)}
        />
      ) : null}
    </>
  );
}

function Board({ module, place }: { module: ApptModule; place: DeskPlace }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const [day, setDay] = useState(() => istDayKey(Date.now()));
  const [picked, setPicked] = useState<Picked | null>(null);
  const [shut, setShut] = useState<string | null>(null);
  const { data, error, reload } = useAsyncResource(
    () =>
      appointmentDeskOf(module)
        .board(token, place.id, day)
        .then((board) => ({ board, loadedAt: Date.now() })),
    `${module}|${place.id}|${day}`,
  );
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  const board = data?.board.date === day ? data.board : null;
  const model = board && data ? boardModel(board, data.loadedAt) : null;
  const emptyDay = board ? emptyDayText(board, words) : null;

  const press = (row: BoardRow, column: BoardColumn) => {
    const hit = model?.hits[boardKey(row.key, column.key)];
    const staff = board?.staff.find((p) => p.id === personOfRow(row.key));
    if (!hit && !staff) return;
    Feedback.select();
    if (hit) setPicked({ ...hit, at: Date.now() });
    else if (staff) setShut(closedText(staff, column.label, words));
  };

  return (
    <ScreenContainer title={place.name}>
      {place.status === 'draft' ? <Notice tone="warning" text={`This ${words.place} is a draft. ${words.Customer}s can book once it’s published.`} /> : null}
      <View style={styles.bleed}>
        <DateStrip value={day} onChange={setDay} count={BOARD_DAYS} />
      </View>
      {board && model ? (
        <>
          <View style={styles.sheetLine}>
            <Text style={styles.totals}>{totalsText(board.totals)}</Text>
            <TextLink label="Refresh" onPress={reload} />
          </View>
          {emptyDay ? (
            <Notice tone="warning" text={emptyDay} />
          ) : board.staff.length ? (
            <>
              <VendorBoard rows={model.rows} columns={model.columns} cells={model.cells} onCellPress={press} corner={words.Staff} />
              <Legend items={boardLegend(model.cells)} />
            </>
          ) : (
            <EmptyState icon="people-outline" title={`No ${words.staffs} yet`} message={`${words.Staffs} the owner adds show up here.`} />
          )}
        </>
      ) : error ? (
        <ErrorBanner message={errorText(error)} onRetry={reload} />
      ) : (
        <View style={styles.skeletons}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={52} radius={10} />
          ))}
        </View>
      )}

      <Section title="More" />
      <View style={styles.rows}>
        <Row
          icon="people-outline"
          title="Today’s token queue"
          subtitle="Walk-ins, call next, and a waiting room screen"
          onPress={() => router.push({ pathname: '/(customer)/appointment-desk/[module]/[id]/queue', params: { module, id: place.id } })}
        />
        <Row
          icon="receipt-outline"
          title="Appointments"
          subtitle={`Upcoming and past, with each ${words.customer}`}
          onPress={() => router.push({ pathname: '/(customer)/appointment-desk/[module]/[id]/bookings', params: { module, id: place.id } })}
        />
      </View>

      <TimeSheet
        module={module}
        place={place}
        picked={picked}
        onClose={() => setPicked(null)}
        onDone={() => {
          setPicked(null);
          reload();
        }}
      />
      <BottomSheet visible={!!shut} onClose={() => setShut(null)} title="Not open for bookings">
        <Text style={styles.text}>{shut}</Text>
      </BottomSheet>
    </ScreenContainer>
  );
}

/** A salon's or clinic's day: stylists or doctors against times; tap a time to see the appointment, mark arrivals, cancel, or block it. */
export function PlaceBoardScreen({ module }: { module: ApptModule }) {
  const token = useAuthToken();
  const words = WORDS[module];
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => appointmentDeskOf(module).places(token), `${module}-desk`);
  const place = data?.find((p) => p.id === id);
  if (place) return <Board module={module} place={place} />;
  return (
    <ScreenContainer title="Board">
      {data ? (
        <EmptyState icon="lock-closed-outline" title="You can’t open this board" message={`The ${words.place} isn’t yours, or the owner hasn’t given you ${words.place} permissions.`} />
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
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  totals: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text, flex: 1 },
  sheetLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
  skeletons: { gap: Spacing.one },
  rows: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  rowIcon: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(180,92,242,0.14)' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
});
