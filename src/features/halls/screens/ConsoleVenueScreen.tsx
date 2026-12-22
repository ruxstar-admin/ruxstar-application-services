import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { useCan } from '@/features/admin/access';
import { Card, Fact, Facts, Note, ReasonSheet, consoleStyles, errorText } from '@/features/admin/components/parts';
import { shortDate } from '@/features/admin/labels';
import { PhotoStrip } from '@/features/turf/components/PhotoStrip';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { timeAgo } from '@/lib/time';
import { ConsoleHallsService } from '@/services/hall-service';
import type { ConsoleVenueDetail } from '@/types/halls';
import { AMENITY, SESSION_NAME, VENUE_STATUS, capacityText, packageText } from '../lib/halls';

/** Drafts and live venues can be taken down; one already taken down can't. */
function TakeDown({ detail, onDone }: { detail: ConsoleVenueDetail; onDone: (next: ConsoleVenueDetail, message: string) => void }) {
  const token = useAuthToken();
  const canManage = useCan('businesses.manage');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const { venue, bookings } = detail;
  if (!canManage || venue.status === 'removed') return null;

  const message = bookings.upcoming
    ? `It leaves the listings for good. ${bookings.upcoming === 1 ? 'The booking' : `All ${bookings.upcoming} bookings`} still to come ${bookings.upcoming === 1 ? 'is' : 'are'} cancelled and refunded in full, platform fee included. The owner and every customer see your reason. This can’t be undone.`
    : 'It leaves the listings for good. Nobody has a booking still to come. The owner sees your reason. This can’t be undone.';

  const takeDown = async (reason: string) => {
    setBusy(true);
    setError(null);
    try {
      const { venue: next, refunded } = await ConsoleHallsService.takeDown(token, venue.id, reason, { idempotencyKey: key.current });
      key.current = newIdempotencyKey();
      Feedback.success();
      setOpen(false);
      onDone(
        { venue: next, bookings: { ...bookings, upcoming: 0 } },
        refunded
          ? `Venue taken down. ${refunded === 1 ? '1 booking is' : `${refunded} bookings are`} being refunded, and the owner and customers have been told why.`
          : 'Venue taken down. The owner has been told why.',
      );
    } catch (err) {
      Feedback.error();
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      setOpen(false);
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.actions}>
      {error ? <ErrorBanner message={error} /> : null}
      <PrimaryButton label="Take down" variant="outline" onPress={() => setOpen(true)} disabled={busy} />
      <ReasonSheet
        visible={open}
        title={`Take down ${venue.name}?`}
        message={message}
        prompt="Reason"
        placeholder="For example: the photos aren’t of this venue."
        confirmLabel={bookings.upcoming ? 'Take down and refund' : 'Take down'}
        loading={busy}
        onConfirm={takeDown}
        onCancel={() => setOpen(false)}
      />
    </View>
  );
}

/** One function hall venue for the Ruxstar team: who runs it, its halls, packages, add-ons and bookings, and taking it down. */
export function ConsoleVenueScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const canAudit = useCan('audit.view');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload, setData } = useAsyncResource(() => ConsoleHallsService.venue(token, id), `console-venue|${id}`);
  const [done, setDone] = useState<string | null>(null);
  const venue = data?.venue;

  return (
    <ScreenContainer title="Venue">
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={5}>
        {data && venue ? (
          <>
            <PhotoStrip photos={venue.photos} name={venue.name} />

            <View style={styles.head}>
              <View style={styles.flex}>
                <Text style={styles.name}>{venue.name}</Text>
                <Text style={consoleStyles.muted}>{[venue.venue.address, venue.venue.city, venue.venue.pincode].filter(Boolean).join(', ')}</Text>
              </View>
              <Badge {...VENUE_STATUS[venue.status]} />
            </View>

            {done ? <Note>{done}</Note> : null}
            {venue.removal ? <Note tone="danger">{`Taken down by Ruxstar ${timeAgo(venue.removal.at)}: ${venue.removal.reason}`}</Note> : null}

            <Card>
              <Facts>
                <Fact label="Business" value={venue.business.name} />
                <Fact label="Bookings" value={`${data.bookings.total} paid · ${data.bookings.upcoming} still to come · ${data.bookings.cancelled} cancelled`} />
                <Fact label="Payment" value={venue.terms.text} />
                <Fact label="Refunds" value={venue.refundRule} />
                <Fact label="What it has" value={venue.amenities.length ? venue.amenities.map((a) => AMENITY[a].label).join(', ') : 'Nothing listed'} />
                {venue.status === 'draft' && venue.missing.length ? <Fact label="Missing to publish" value={venue.missing.join(', ')} warn /> : null}
                <Fact label="Published" value={venue.publishedAt ? shortDate(venue.publishedAt) : 'Not yet'} />
                <Fact label="Venue id" value={venue.id} />
              </Facts>
            </Card>

            <Card>
              <Text style={consoleStyles.muted}>Halls</Text>
              {venue.hallList.length ? (
                venue.hallList.map((h) => (
                  <Text key={h.id} style={consoleStyles.body}>
                    {`${h.name} · ${capacityText(h)} · ${h.sessions.map((s) => `${SESSION_NAME[s.session]} ${money(s.price)}`).join(', ')}${h.status === 'paused' ? ' (paused)' : ''}`}
                  </Text>
                ))
              ) : (
                <Text style={consoleStyles.body}>None yet</Text>
              )}
            </Card>

            <Card>
              <Text style={consoleStyles.muted}>Packages and add-ons</Text>
              {venue.packages.map((p) => (
                <Text key={p.id} style={consoleStyles.body}>
                  {`${p.name} · ${packageText(p)}${p.status === 'paused' ? ' (paused)' : ''}`}
                </Text>
              ))}
              {venue.addOns.map((a) => (
                <Text key={a.id} style={consoleStyles.body}>
                  {`${a.name} · ${money(a.price)}${a.status === 'paused' ? ' (paused)' : ''}`}
                </Text>
              ))}
              {!venue.packages.length && !venue.addOns.length ? <Text style={consoleStyles.body}>None yet</Text> : null}
            </Card>

            {venue.description ? (
              <Card>
                <Text style={consoleStyles.muted}>About</Text>
                <Text style={consoleStyles.body} selectable>
                  {venue.description}
                </Text>
              </Card>
            ) : null}

            <TakeDown
              detail={data}
              onDone={(next, message) => {
                setData(next);
                setDone(message);
                reload();
              }}
            />

            <View style={styles.links}>
              <TextLink label="Open the owner’s business" onPress={() => router.push({ pathname: '/(admin)/business/[id]', params: { id: venue.business.id } })} />
              {canAudit ? <TextLink label="History for this venue" onPress={() => router.push({ pathname: '/(admin)/audit', params: { target: venue.id } })} /> : null}
            </View>
          </>
        ) : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two },
  name: { ...Typography.title, color: Brand.text },
  actions: { gap: Spacing.two, marginTop: Spacing.two },
  links: { gap: Spacing.three, alignItems: 'flex-start', marginTop: Spacing.two },
});
