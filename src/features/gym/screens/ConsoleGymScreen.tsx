import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { useCan } from '@/features/admin/access';
import { Card, Fact, Facts, Note, ReasonSheet, consoleStyles, errorText } from '@/features/admin/components/parts';
import { shortDate } from '@/features/admin/labels';
import { PhotoStrip } from '@/features/turf/components/PhotoStrip';
import { hoursText } from '@/features/turf/lib/turf';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { timeAgo } from '@/lib/time';
import { ConsoleGymService } from '@/services/gym-service';
import type { ConsoleGymDetail } from '@/types/gym';
import { GYM_STATUS, planName, planPriceText } from '../lib/gym';

/** Suspending a draft or live gym, and lifting a suspension. */
function Actions({ detail, onDone }: { detail: ConsoleGymDetail; onDone: (message: string) => void }) {
  const token = useAuthToken();
  const canManage = useCan('businesses.manage');
  const [open, setOpen] = useState<'suspend' | 'reinstate' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const { gym, memberships } = detail;
  if (!canManage) return null;
  const suspended = gym.status === 'suspended';

  const run = async (send: () => Promise<{ refunded: number }>, message: (refunded: number) => string) => {
    setBusy(true);
    setError(null);
    try {
      const { refunded } = await send();
      key.current = newIdempotencyKey();
      Feedback.success();
      setOpen(null);
      onDone(message(refunded));
    } catch (err) {
      Feedback.error();
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      setOpen(null);
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const suspendMessage = memberships.upcoming
    ? `It leaves the listings and nobody can join. ${memberships.upcoming === 1 ? 'The membership' : `All ${memberships.upcoming} memberships`} not started yet ${memberships.upcoming === 1 ? 'is' : 'are'} cancelled and refunded in full, platform fee included. Members already training keep their memberships. The owner sees your reason.`
    : 'It leaves the listings and nobody can join. Members already training keep their memberships. The owner sees your reason.';

  return (
    <View style={styles.actions}>
      {error ? <ErrorBanner message={error} /> : null}
      {suspended ? (
        <PrimaryButton label="Reinstate" variant="outline" onPress={() => setOpen('reinstate')} disabled={busy} />
      ) : (
        <PrimaryButton label="Suspend" variant="outline" onPress={() => setOpen('suspend')} disabled={busy} />
      )}
      <ReasonSheet
        visible={open === 'suspend'}
        title={`Suspend ${gym.name}?`}
        message={suspendMessage}
        prompt="Reason"
        placeholder="For example: the photos aren’t of this gym."
        confirmLabel={memberships.upcoming ? 'Suspend and refund' : 'Suspend'}
        loading={busy}
        onConfirm={(reason) =>
          run(
            () => ConsoleGymService.suspend(token, gym.id, reason, { idempotencyKey: key.current }),
            (refunded) =>
              refunded
                ? `Gym suspended. ${refunded === 1 ? '1 membership is' : `${refunded} memberships are`} being refunded, and the owner and members have been told why.`
                : 'Gym suspended. The owner has been told why.',
          )
        }
        onCancel={() => setOpen(null)}
      />
      <ConfirmSheet
        visible={open === 'reinstate'}
        title={`Reinstate ${gym.name}?`}
        message={
          gym.publishedAt
            ? 'It goes back on the listings and people can join again. Memberships refunded when it was suspended stay refunded.'
            : 'It was never published, so it goes back to being a draft the owner can finish and publish.'
        }
        confirmLabel="Reinstate"
        loading={busy}
        onConfirm={() =>
          run(
            () => ConsoleGymService.reinstate(token, gym.id, { idempotencyKey: key.current }),
            () => (gym.publishedAt ? 'Gym reinstated and back on the listings.' : 'Gym reinstated as a draft.'),
          )
        }
        onCancel={() => setOpen(null)}
      />
    </View>
  );
}

/** One gym for the Ruxstar team: who runs it, its plans, trainers and members, and suspending or reinstating it. */
export function ConsoleGymScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const canAudit = useCan('audit.view');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => ConsoleGymService.gym(token, id), `console-gym|${id}`);
  const [done, setDone] = useState<string | null>(null);
  const gym = data?.gym;

  return (
    <ScreenContainer title="Gym">
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={5}>
        {data && gym ? (
          <>
            <PhotoStrip photos={gym.photos} name={gym.name} />

            <View style={styles.head}>
              <View style={styles.flex}>
                <Text style={styles.name}>{gym.name}</Text>
                <Text style={consoleStyles.muted}>{[gym.venue.address, gym.venue.city, gym.venue.pincode].filter(Boolean).join(', ')}</Text>
              </View>
              <Badge {...GYM_STATUS[gym.status]} />
            </View>

            {done ? <Note>{done}</Note> : null}
            {gym.suspension ? <Note tone="danger">{`Suspended by Ruxstar ${timeAgo(gym.suspension.at)}: ${gym.suspension.reason}`}</Note> : null}

            <Card>
              <Facts>
                <Fact label="Business" value={gym.business.name} />
                <Fact
                  label="Memberships"
                  value={`${data.memberships.active} active · ${data.memberships.upcoming} starting · ${data.memberships.total} in all · ${data.memberships.cancelled} cancelled`}
                />
                <Fact label="Who for" value={gym.womenOnly ? 'Women only' : 'Everyone'} />
                <Fact label="Open" value={gym.hours.length ? hoursText(gym.hours) : 'No hours set'} />
                <Fact label="What it has" value={gym.facilities.length ? gym.facilities.map((f) => f.name).join(', ') : 'Nothing listed'} />
                {gym.status === 'draft' && gym.missing.length ? <Fact label="Missing to publish" value={gym.missing.join(', ')} warn /> : null}
                <Fact label="Published" value={gym.publishedAt ? shortDate(gym.publishedAt) : 'Not yet'} />
                <Fact label="Gym id" value={gym.id} />
              </Facts>
            </Card>

            <Card>
              <Text style={consoleStyles.muted}>Plans</Text>
              {gym.plans.length ? (
                gym.plans.map((p) => (
                  <Text key={p.kind} style={consoleStyles.body}>
                    {`${planName(p)} · ${planPriceText(p)}${p.freezeDays ? ` · ${p.freezeDays} freeze days` : ''}${p.enabled ? '' : ' (off)'}`}
                  </Text>
                ))
              ) : (
                <Text style={consoleStyles.body}>None yet</Text>
              )}
            </Card>

            {gym.trainers.length ? (
              <Card>
                <Text style={consoleStyles.muted}>Trainers</Text>
                {gym.trainers.map((t) => (
                  <Text key={t.id} style={consoleStyles.body}>
                    {t.speciality ? `${t.name} · ${t.speciality}` : t.name}
                  </Text>
                ))}
              </Card>
            ) : null}

            {gym.description ? (
              <Card>
                <Text style={consoleStyles.muted}>About</Text>
                <Text style={consoleStyles.body} selectable>
                  {gym.description}
                </Text>
              </Card>
            ) : null}

            <Actions
              detail={data}
              onDone={(message) => {
                setDone(message);
                reload();
              }}
            />

            <View style={styles.links}>
              <TextLink label="Open the owner’s business" onPress={() => router.push({ pathname: '/(admin)/business/[id]', params: { id: gym.business.id } })} />
              {canAudit ? <TextLink label="History for this gym" onPress={() => router.push({ pathname: '/(admin)/audit', params: { target: gym.id } })} /> : null}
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
