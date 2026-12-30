import { useCallback } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Fact, Facts, Notice, Section } from '@/features/coaching/components/Parts';
import { ListingReviews } from '@/features/reviews/components/ListingReviews';
import { PhotoStrip } from '@/features/turf/components/PhotoStrip';
import { hoursText, mapsUrl } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useVisit } from '@/hooks/use-visit';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { GymService } from '@/services/gym-service';
import type { GymDetail, PlanView, TrainerView } from '@/types/gym';
import { FACILITY, planName, planPriceText } from '../lib/gym';

function PlanCard({ plan, onJoin }: { plan: PlanView; onJoin?: () => void }) {
  const freeze = plan.freezeDays > 0 ? `Freeze up to ${plan.freezeDays} day${plan.freezeDays === 1 ? '' : 's'}` : null;
  const body = (
    <>
      <View style={styles.planText}>
        <Text style={styles.name}>{planName(plan)}</Text>
        <Text style={styles.price}>{planPriceText(plan)}</Text>
        {freeze ? <Text style={styles.small}>{freeze}</Text> : null}
        {plan.kind === 'trial' ? <Text style={styles.small}>Once per member</Text> : null}
      </View>
      {onJoin ? <Ionicons name="chevron-forward" size={18} color={Brand.textMuted} /> : null}
    </>
  );
  if (!onJoin) return <View style={styles.card}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[planName(plan), planPriceText(plan), freeze].filter(Boolean).join(', ')}
      accessibilityHint="Pick a start date and join"
      onPress={() => {
        Feedback.tap();
        onJoin();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

function TrainerLine({ trainer }: { trainer: TrainerView }) {
  return <Fact icon="person-circle-outline" title={trainer.speciality ? `${trainer.name} · ${trainer.speciality}` : trainer.name} detail={trainer.about} />;
}

function GymView({ gym }: { gym: GymDetail }) {
  useVisit(gym.business.id);
  const router = useRouter();
  const join = (plan?: PlanView['kind']) => router.push({ pathname: '/(customer)/gym/join/[id]', params: { id: gym.id, ...(plan ? { plan } : {}) } });
  const joinable = gym.canJoin && gym.plans.length > 0;

  const footer = joinable ? (
    <PrimaryButton label="Pick a plan and join" onPress={() => join(gym.plans.length === 1 ? gym.plans[0]!.kind : undefined)} />
  ) : (
    <PrimaryButton label={gym.whyNot ?? 'Not taking members right now'} disabled onPress={() => undefined} />
  );

  return (
    <ScreenContainer title="Gym" footer={footer}>
      <PhotoStrip photos={gym.photos} name={gym.name} dimmed={!gym.canJoin} />
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{gym.name}</Text>
          {gym.womenOnly ? <Badge label="Women only" tone="accent" /> : null}
        </View>
        <Text style={styles.muted}>{`By ${gym.business.name}`}</Text>
      </View>

      {gym.status === 'suspended' ? <Notice tone="error" text="Ruxstar suspended this gym. It isn’t taking members." /> : null}
      {gym.status !== 'suspended' && !gym.canJoin && gym.whyNot ? <Notice tone="warning" text={gym.whyNot} /> : null}
      {gym.womenOnly ? <Notice text="Only women can join this gym." /> : null}

      <Facts>
        <Fact icon="location-outline" title={gym.venue.address} detail={[gym.venue.city, gym.venue.pincode].filter(Boolean).join(' ')} />
        <Fact icon="time-outline" title="Open" detail={hoursText(gym.hours)} />
      </Facts>
      <View style={styles.links}>
        <TextLink label="Get directions" onPress={() => Linking.openURL(mapsUrl(gym.venue))} />
      </View>

      <Section title="Plans" />
      {gym.plans.length ? (
        gym.plans.map((p) => <PlanCard key={p.kind} plan={p} onJoin={gym.canJoin ? () => join(p.kind) : undefined} />)
      ) : (
        <Text style={styles.small}>No plans on sale right now.</Text>
      )}
      {gym.platformFee && gym.plans.some((p) => p.price > 0) ? (
        <Text style={styles.small}>{`Plus a ${money(gym.platformFee)} platform fee on paid plans. Paid in full when you join.`}</Text>
      ) : null}
      <Text style={styles.small}>You can cancel before your start date and get it back, less the platform fee.</Text>

      {gym.facilities.length ? (
        <>
          <Section title="Facilities" />
          <View style={styles.facilities}>
            {gym.facilities.map((f) => (
              <View key={f.key} style={styles.facility} accessible accessibilityLabel={f.name}>
                <Ionicons name={FACILITY[f.key]?.icon ?? 'ellipse-outline'} size={16} color={Brand.primarySoft} />
                <Text style={styles.facilityText}>{f.name}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {gym.trainers.length ? (
        <>
          <Section title="Trainers" />
          <Facts>
            {gym.trainers.map((t) => (
              <TrainerLine key={t.id} trainer={t} />
            ))}
          </Facts>
        </>
      ) : null}

      <ListingReviews module="gym" listing={{ type: 'gym', id: gym.id }} business={gym.business.name} rating={gym.rating} />

      {gym.description ? (
        <>
          <Section title="About" />
          <Text style={styles.description}>{gym.description}</Text>
        </>
      ) : null}
    </ScreenContainer>
  );
}

/** One gym: photos, where it is, hours, plans with prices, facilities, trainers and reviews. */
export function GymScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => GymService.get(token, id), id);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));

  return data ? (
    <GymView gym={data} />
  ) : (
    <ScreenContainer title="Gym">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={4}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  head: { gap: Spacing.one, marginTop: Spacing.two },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  title: { ...Typography.title, color: Brand.text, flexShrink: 1 },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.four },
  facilities: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  facility: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    minHeight: 36,
    borderRadius: Radius.pill,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  facilityText: { ...Typography.caption, fontSize: 13, color: Brand.text },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  pressed: { opacity: 0.85 },
  planText: { flex: 1, gap: 2 },
  name: { ...Typography.bodyStrong, fontSize: 16, color: Brand.text },
  price: { ...Typography.caption, fontSize: 14, color: Brand.primarySoft },
  description: { ...Typography.body, lineHeight: 24, color: Brand.textMuted },
});
