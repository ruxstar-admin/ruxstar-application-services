import { useCallback } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { RefundLine } from '@/components/booking';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Fact, Facts, Notice, Section } from '@/features/coaching/components/Parts';
import { ListingReviews } from '@/features/reviews/components/ListingReviews';
import { PhotoStrip } from '@/features/turf/components/PhotoStrip';
import { hoursText, mapsUrl, refundTiers } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useVisit } from '@/hooks/use-visit';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { appointmentsOf } from '@/services/appointment-service';
import type { ApptModule, PlaceDetail, ServiceView } from '@/types/appointments';
import { TokenBox } from '../components/Tokens';
import { AMENITY, AUDIENCE, WORDS, doneByText, durationText, staffText } from '../lib/appointments';

function ServiceCard({ module, service, place, onBook }: { module: ApptModule; service: ServiceView; place: PlaceDetail; onBook?: () => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.name}>{service.name}</Text>
        {service.status === 'paused' ? <Badge label="Not taking bookings" tone="warning" /> : null}
      </View>
      <Text style={styles.price}>{`${durationText(service.minutes)} · ${money(service.price)}`}</Text>
      {service.description ? <Text style={styles.small}>{service.description}</Text> : null}
      <Text style={styles.small}>{doneByText(service, place.staffList, WORDS[module])}</Text>
      {onBook ? <PrimaryButton label="Book this" variant="outline" onPress={onBook} /> : null}
    </View>
  );
}

function PlaceView({ module, place }: { module: ApptModule; place: PlaceDetail }) {
  useVisit(place.business.id);
  const router = useRouter();
  const words = WORDS[module];
  const book = (serviceId?: string) =>
    router.push({ pathname: '/(customer)/appointments/[module]/book/[id]', params: { module, id: place.id, ...(serviceId ? { service: serviceId } : {}) } });
  const live = place.serviceList.filter((s) => s.status === 'live');
  const staff = place.staffList.filter((p) => p.status === 'live');
  const kinds = [place.audience ? AUDIENCE[place.audience] : null, place.categories.map((c) => c.name).join(', ')].filter(Boolean).join(' · ');

  const footer = place.canBook && live.length ? (
    <PrimaryButton label="Book an appointment" onPress={() => book(live.length === 1 ? live[0]!.id : undefined)} />
  ) : (
    <PrimaryButton label={place.whyNot ?? 'Not taking bookings right now'} disabled onPress={() => undefined} />
  );

  return (
    <ScreenContainer title={words.Place} footer={footer}>
      <PhotoStrip photos={place.photos} name={place.name} dimmed={!place.canBook} />
      <View style={styles.head}>
        <Text style={styles.title}>{place.name}</Text>
        <Text style={styles.muted}>{`By ${place.business.name}`}</Text>
        {kinds ? <Text style={styles.text}>{kinds}</Text> : null}
      </View>

      {place.status === 'removed' ? <Notice tone="error" text={`Ruxstar took this ${words.place} down. It isn’t taking bookings.`} /> : null}
      {place.status !== 'removed' && !place.canBook && place.whyNot ? <Notice tone="warning" text={place.whyNot} /> : null}

      <Facts>
        <Fact icon="location-outline" title={place.venue.address} detail={[place.venue.city, place.venue.pincode].filter(Boolean).join(' ')} />
        <Fact icon="time-outline" title={hoursText(place.hours)} />
        {place.registration ? <Fact icon="ribbon-outline" title="Registered" detail={place.registration} /> : null}
      </Facts>
      <TextLink label="Get directions" onPress={() => Linking.openURL(mapsUrl(place.venue))} />

      {place.amenities.length ? (
        <>
          <Section title="Amenities" />
          <View style={styles.amenities}>
            {place.amenities.map((a) => (
              <View key={a} style={styles.amenity} accessible accessibilityLabel={AMENITY[a].label}>
                <Ionicons name={AMENITY[a].icon} size={16} color={Brand.primarySoft} />
                <Text style={styles.amenityText}>{AMENITY[a].label}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Section title={`${words.Services} and prices`} />
      {place.serviceList.map((s) => (
        <ServiceCard key={s.id} module={module} service={s} place={place} onBook={place.canBook && s.status === 'live' ? () => book(s.id) : undefined} />
      ))}
      {place.platformFee ? <Text style={styles.small}>{`Plus a ${money(place.platformFee)} platform fee on each appointment.`}</Text> : null}

      {staff.length ? (
        <>
          <Section title={words.Staffs} />
          <Facts>
            {staff.map((p) => (
              <Fact key={p.id} icon="person-outline" title={staffText(p)} detail={[hoursText(p.hours), p.about].filter(Boolean).join('\n')} />
            ))}
          </Facts>
        </>
      ) : null}

      {place.status === 'live' ? <TokenBox module={module} placeId={place.id} own={place.whyNot === `This is your ${words.place}.`} /> : null}

      <RefundLine tiers={refundTiers(place.refunds)} what="the appointment starts" />
      <Text style={styles.small}>{`If the ${words.place} cancels, you get everything back.`}</Text>
      <Text style={styles.small}>{place.changeRule ?? `This ${words.place} doesn’t allow time changes after booking.`}</Text>

      <ListingReviews module={module} listing={{ type: 'place', id: place.id }} business={place.business.name} rating={place.rating} />

      {place.description ? (
        <>
          <Section title="About" />
          <Text style={styles.description}>{place.description}</Text>
        </>
      ) : null}
    </ScreenContainer>
  );
}

/** One salon or clinic: photos, where it is, hours, amenities, each service with its length and price, who works there, the refund rule and reviews. */
export function PlaceScreen({ module }: { module: ApptModule }) {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => appointmentsOf(module).get(token, id), `${module}|${id}`);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));

  return data ? (
    <PlaceView module={module} place={data} />
  ) : (
    <ScreenContainer title={WORDS[module].Place}>
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={4}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  head: { gap: Spacing.one, marginTop: Spacing.two },
  title: { ...Typography.title, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  text: { ...Typography.body, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  amenity: {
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
  amenityText: { ...Typography.caption, fontSize: 13, color: Brand.text },
  card: { gap: Spacing.one, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  name: { ...Typography.bodyStrong, fontSize: 16, color: Brand.text, flexShrink: 1 },
  price: { ...Typography.caption, fontSize: 14, color: Brand.primarySoft },
  description: { ...Typography.body, lineHeight: 24, color: Brand.textMuted },
});
