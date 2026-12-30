import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { Feedback } from '@/lib/haptics';
import { withActionKey } from '@/lib/idempotency';
import { DeskService, EventStaffService } from '@/services/events-service';
import type { DeskBooking } from '@/types/events';
import { errorText } from '../lib/messages';

function BookingRow({ eventId, booking, onRefunded }: { eventId: string; booking: DeskBooking; onRefunded: () => void }) {
  const token = useAuthToken();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refund = async () => {
    setBusy(true);
    setError(null);
    try {
      await withActionKey('event-refund', { id: booking.id, reason: reason.trim() }, (idempotencyKey) =>
        EventStaffService.refund(token, eventId, booking.id, reason.trim(), { idempotencyKey }),
      );
      Feedback.success();
      setAsking(false);
      onRefunded();
    } catch (err) {
      Feedback.error();
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={[styles.name, styles.flex]}>{`Booking #${booking.orderNo}`}</Text>
        <Badge label={booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'} tone={booking.status === 'confirmed' ? 'success' : 'neutral'} />
      </View>
      <Text style={styles.body}>{booking.tickets.map((t) => `${t.name} (${t.tier}${t.in ? ', came in' : ''})`).join(', ')}</Text>
      <Text style={styles.muted}>
        {[booking.total ? money(booking.total) : 'Free', booking.refunded ? `${money(booking.refunded)} refunded` : null, booking.reason].filter(Boolean).join(' · ')}
      </Text>
      {booking.canRefund ? <PrimaryButton label={booking.total ? 'Refund' : 'Cancel booking'} variant="outline" onPress={() => setAsking(true)} /> : null}
      <BottomSheet visible={asking} onClose={() => setAsking(false)} title={booking.total ? `Refund booking #${booking.orderNo}?` : `Cancel booking #${booking.orderNo}?`}>
        <InputField label="Why? They’re told this" value={reason} onChangeText={setReason} maxLength={300} multiline placeholder="e.g. Booked the wrong day" />
        <Text style={styles.muted}>
          {booking.total
            ? `All ${booking.tickets.length} tickets are cancelled and the full ${money(booking.total)} goes back to how they paid. This can’t be undone.`
            : `All ${booking.tickets.length} tickets are cancelled. This can’t be undone.`}
        </Text>
        {error ? <ErrorBanner message={error} /> : null}
        <PrimaryButton
          label={booking.total ? `Refund ${money(booking.total)}` : 'Cancel the booking'}
          loading={busy}
          disabled={reason.trim().length < 5}
          onPress={() => void refund()}
        />
        <PrimaryButton label="Keep it" variant="outline" disabled={busy} onPress={() => setAsking(false)} />
      </BottomSheet>
    </View>
  );
}

function Bookings({ eventId, q, onRefunded }: { eventId: string; q: string; onRefunded: () => void }) {
  const token = useAuthToken();
  const list = usePaginated((cursor) => EventStaffService.bookings(token, eventId, q || undefined, cursor));
  if (list.loading) return <Text style={styles.muted}>Loading…</Text>;
  if (list.error && !list.items.length) return <ErrorBanner message={errorText(list.error)} onRetry={list.refresh} />;
  if (!list.items.length) return <Text style={styles.muted}>{q ? 'No booking matches.' : 'No bookings yet.'}</Text>;
  return (
    <>
      {list.items.map((b) => (
        <BookingRow
          key={b.id}
          eventId={eventId}
          booking={b}
          onRefunded={() => {
            list.refresh();
            onRefunded();
          }}
        />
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

function Sales({ eventId, version }: { eventId: string; version: number }) {
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(() => EventStaffService.sales(token, eventId), `${eventId}:${version}`);
  return (
    <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={2}>
      {data ? (
        <View style={styles.card}>
          <View style={styles.stats}>
            <Stat label="Collected" value={money(data.collected)} />
            <Stat label="Refunded" value={money(data.refunded)} />
            <Stat label="Organiser’s share" value={money(data.share)} />
            <Stat label={`Tickets, ${data.bookings} booking${data.bookings === 1 ? '' : 's'}`} value={data.tickets} />
          </View>
          {data.tiers.map((t) => (
            <View key={t.id} style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.name}>{t.name}</Text>
                <Text style={styles.muted}>{t.price ? money(t.price) : 'Free'}</Text>
              </View>
              <Text style={styles.name}>{`${t.sold} sold`}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </AsyncBoundary>
  );
}

/** Money collected at one event, and refunding a booking in full with a reason. Same as the website. */
export function DeskSalesScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: event, loading, error, reload } = useAsyncResource(() => DeskService.get(token, id), id);
  const [typed, setTyped] = useState('');
  const [q, setQ] = useState('');
  const [version, setVersion] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const sales = event?.can.includes('sales');
  const find = () => {
    const text = typed.trim();
    if (text && text.length < 4) return setProblem('Type at least 4 characters.');
    setProblem(null);
    setQ(text);
  };

  return (
    <ScreenContainer title={!event || sales ? 'Sales' : 'Refunds'}>
      <AsyncBoundary loading={loading} error={error} hasData={!!event} onRetry={reload} skeletonRows={4}>
        {event ? (
          <>
            <Text style={styles.muted}>{event.title}</Text>
            {sales ? <Sales eventId={id} version={version} /> : null}
            {event.can.includes('refunds') ? (
              <>
                <Text style={styles.section}>Give a refund</Text>
                <InputField
                  label="Find a booking"
                  value={typed}
                  maxLength={20}
                  onChangeText={setTyped}
                  onSubmitEditing={find}
                  returnKeyType="search"
                  autoCorrect={false}
                  placeholder="Booking number, code or mobile"
                  error={problem ?? undefined}
                />
                <PrimaryButton label="Find" variant="outline" onPress={find} />
                {note ? <Text style={styles.note}>{note}</Text> : null}
                <Bookings
                  key={q}
                  eventId={id}
                  q={q}
                  onRefunded={() => {
                    setNote('Done. The customer was told, with your reason.');
                    setVersion((v) => v + 1);
                  }}
                />
              </>
            ) : null}
          </>
        ) : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  stat: { minWidth: 120, gap: 2 },
  statValue: { ...Typography.heading, fontSize: 20, color: Brand.text },
  section: { ...Typography.bodyStrong, color: Brand.text, marginTop: Spacing.two },
  name: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  body: { ...Typography.body, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
  note: { ...Typography.caption, fontSize: 14, color: Brand.success },
});
