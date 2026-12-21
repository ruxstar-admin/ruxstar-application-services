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
import { GROUND_STATUS, hoursText } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { timeAgo } from '@/lib/time';
import { consoleAppointmentsOf } from '@/services/appointment-service';
import type { ApptModule, ConsolePlaceDetail } from '@/types/appointments';
import { AMENITY, AUDIENCE, WORDS, durationText, staffText } from '../lib/appointments';

/** Drafts and live places can be taken down; one already taken down can't. */
function TakeDown({ module, detail, onDone }: { module: ApptModule; detail: ConsolePlaceDetail; onDone: (next: ConsolePlaceDetail, message: string) => void }) {
  const token = useAuthToken();
  const canManage = useCan('businesses.manage');
  const words = WORDS[module];
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const { place, bookings } = detail;
  if (!canManage || place.status === 'removed') return null;

  const message = bookings.upcoming
    ? `It leaves the listings for good. ${bookings.upcoming === 1 ? 'The appointment' : `All ${bookings.upcoming} appointments`} still to come ${bookings.upcoming === 1 ? 'is' : 'are'} cancelled and refunded in full, platform fee included. The owner and every ${words.customer} see your reason. This can’t be undone.`
    : 'It leaves the listings for good. Nobody has an appointment still to come. The owner sees your reason. This can’t be undone.';

  const takeDown = async (reason: string) => {
    setBusy(true);
    setError(null);
    try {
      const { place: next, refunded } = await consoleAppointmentsOf(module).takeDown(token, place.id, reason, { idempotencyKey: key.current });
      key.current = newIdempotencyKey();
      Feedback.success();
      setOpen(false);
      onDone(
        { place: next, bookings: { ...bookings, upcoming: 0 } },
        refunded
          ? `${words.Place} taken down. ${refunded === 1 ? '1 appointment is' : `${refunded} appointments are`} being refunded, and the owner and ${words.customer}s have been told why.`
          : `${words.Place} taken down. The owner has been told why.`,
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
        title={`Take down ${place.name}?`}
        message={message}
        prompt="Reason"
        placeholder={module === 'clinic' ? 'For example: the registration number isn’t real.' : `For example: the photos aren’t of this ${words.place}.`}
        confirmLabel={bookings.upcoming ? 'Take down and refund' : 'Take down'}
        loading={busy}
        onConfirm={takeDown}
        onCancel={() => setOpen(false)}
      />
    </View>
  );
}

/** One salon or clinic for the Ruxstar team: who runs it, its people, services and appointments, and taking it down. */
export function ConsolePlaceScreen({ module }: { module: ApptModule }) {
  const router = useRouter();
  const token = useAuthToken();
  const canAudit = useCan('audit.view');
  const words = WORDS[module];
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload, setData } = useAsyncResource(() => consoleAppointmentsOf(module).place(token, id), `${module}|${id}`);
  const [done, setDone] = useState<string | null>(null);
  const place = data?.place;

  return (
    <ScreenContainer title={words.Place}>
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={5}>
        {data && place ? (
          <>
            <PhotoStrip photos={place.photos} name={place.name} />

            <View style={styles.head}>
              <View style={styles.flex}>
                <Text style={styles.name}>{place.name}</Text>
                <Text style={consoleStyles.muted}>{[place.venue.address, place.venue.city, place.venue.pincode].filter(Boolean).join(', ')}</Text>
              </View>
              <Badge {...GROUND_STATUS[place.status]} />
            </View>

            {done ? <Note>{done}</Note> : null}
            {place.removal ? <Note tone="danger">{`Taken down by Ruxstar ${timeAgo(place.removal.at)}: ${place.removal.reason}`}</Note> : null}

            <Card>
              <Facts>
                <Fact label="Business" value={place.business.name} />
                {module === 'clinic' ? <Fact label="Registration" value={place.registration ?? 'Not given'} warn={!place.registration} /> : null}
                {place.audience ? <Fact label="For" value={AUDIENCE[place.audience]} /> : null}
                <Fact label="Hours" value={hoursText(place.hours)} />
                <Fact label="Appointments" value={`${data.bookings.total} paid · ${data.bookings.upcoming} still to come · ${data.bookings.cancelled} cancelled`} />
                <Fact label="Refunds" value={place.refundRule} />
                <Fact label="What it has" value={place.amenities.length ? place.amenities.map((a) => AMENITY[a].label).join(', ') : 'Nothing listed'} />
                {place.status === 'draft' && place.missing.length ? <Fact label="Missing to publish" value={place.missing.join(', ')} warn /> : null}
                <Fact label="Published" value={place.publishedAt ? shortDate(place.publishedAt) : 'Not yet'} />
                <Fact label={`${words.Place} id`} value={place.id} />
              </Facts>
            </Card>

            <Card>
              <Text style={consoleStyles.muted}>{words.Staffs}</Text>
              {place.staffList.length ? (
                place.staffList.map((p) => (
                  <Text key={p.id} style={consoleStyles.body}>
                    {`${staffText(p)}${p.status === 'paused' ? ' (paused)' : ''}`}
                  </Text>
                ))
              ) : (
                <Text style={consoleStyles.body}>None yet</Text>
              )}
            </Card>

            <Card>
              <Text style={consoleStyles.muted}>{words.Services}</Text>
              {place.serviceList.length ? (
                place.serviceList.map((s) => (
                  <Text key={s.id} style={consoleStyles.body}>
                    {`${s.name} · ${durationText(s.minutes)} · ${money(s.price)}${s.status === 'paused' ? ' (paused)' : ''}`}
                  </Text>
                ))
              ) : (
                <Text style={consoleStyles.body}>None yet</Text>
              )}
            </Card>

            {place.description ? (
              <Card>
                <Text style={consoleStyles.muted}>About</Text>
                <Text style={consoleStyles.body} selectable>
                  {place.description}
                </Text>
              </Card>
            ) : null}

            <TakeDown
              module={module}
              detail={data}
              onDone={(next, message) => {
                setData(next);
                setDone(message);
                reload();
              }}
            />

            <View style={styles.links}>
              <TextLink label="Open the owner’s business" onPress={() => router.push({ pathname: '/(admin)/business/[id]', params: { id: place.business.id } })} />
              {canAudit ? <TextLink label={`History for this ${words.place}`} onPress={() => router.push({ pathname: '/(admin)/audit', params: { target: place.id } })} /> : null}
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
