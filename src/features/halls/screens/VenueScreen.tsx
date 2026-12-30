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
import { mapsUrl } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useVisit } from '@/hooks/use-visit';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { HallsService } from '@/services/hall-service';
import type { AddOnView, HallView, PackageView, VenueDetail } from '@/types/halls';
import { ServiceRules } from '../components/Services';
import { ROYALTY_NOTE } from '../lib/services';
import { AMENITY, capacityText, guestsUpTo, PACKAGE_KIND, packageText, refundTiers, sessionPriceText, sessionText } from '../lib/halls';

function Paused() {
  return <Badge label="Not taking bookings" tone="warning" />;
}

function HallCard({ hall, onBook }: { hall: HallView; onBook?: () => void }) {
  return (
    <View style={styles.card}>
      {hall.photos.length ? <PhotoStrip photos={hall.photos} name={hall.name} dimmed={hall.status === 'paused'} /> : null}
      <View style={styles.cardHead}>
        <Text style={styles.name}>{hall.name}</Text>
        {hall.status === 'paused' ? <Paused /> : null}
      </View>
      <Text style={styles.small}>{capacityText(hall)}</Text>
      {hall.sessions.map((s) => (
        <View key={s.session} style={styles.session}>
          <Text style={styles.sessionName}>{sessionText(s)}</Text>
          <Text style={styles.price}>{sessionPriceText(s)}</Text>
        </View>
      ))}
      {hall.description ? <Text style={styles.small}>{hall.description}</Text> : null}
      {onBook ? <PrimaryButton label="Check dates" variant="outline" onPress={onBook} /> : null}
    </View>
  );
}

function PackageCard({ pkg }: { pkg: PackageView }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.name}>{pkg.name}</Text>
        <Badge label={PACKAGE_KIND[pkg.kind]} tone="accent" />
        {pkg.status === 'paused' ? <Paused /> : null}
      </View>
      <Text style={styles.price}>{packageText(pkg)}</Text>
      {pkg.menu ? <Text style={styles.small}>{pkg.menu}</Text> : null}
      <ServiceRules services={pkg.services} />
      {pkg.services.some((s) => s.status === 'live' && s.outside === 'royalty') ? <Text style={styles.small}>{ROYALTY_NOTE}</Text> : null}
    </View>
  );
}

function AddOnLine({ addOn }: { addOn: AddOnView }) {
  return <Fact icon="add-circle-outline" title={`${addOn.name} · ${money(addOn.price)}${addOn.status === 'paused' ? ' · not offered right now' : ''}`} detail={addOn.description} />;
}

function VenueView({ venue }: { venue: VenueDetail }) {
  useVisit(venue.business.id);
  const router = useRouter();
  const book = (hallId?: string) => router.push({ pathname: '/(customer)/halls/book/[id]', params: { id: venue.id, ...(hallId ? { hall: hallId } : {}) } });
  const live = venue.hallList.filter((h) => h.status === 'live');

  const footer =
    venue.canBook && live.length ? (
      <PrimaryButton label="Check dates and book" onPress={() => book(live.length === 1 ? live[0]!.id : undefined)} />
    ) : (
      <PrimaryButton label={venue.whyNot ?? 'Not taking bookings right now'} disabled onPress={() => undefined} />
    );

  return (
    <ScreenContainer title="Venue" footer={footer}>
      <PhotoStrip photos={venue.photos} name={venue.name} dimmed={!venue.canBook} />
      <View style={styles.head}>
        <Text style={styles.title}>{venue.name}</Text>
        <Text style={styles.muted}>{`By ${venue.business.name}`}</Text>
        <Text style={styles.text}>{guestsUpTo(venue.capacity)}</Text>
      </View>

      {venue.status === 'removed' ? <Notice tone="error" text="Ruxstar took this venue down. It isn’t taking bookings." /> : null}
      {venue.status !== 'removed' && !venue.canBook && venue.whyNot ? <Notice tone="warning" text={venue.whyNot} /> : null}

      <Facts>
        <Fact icon="location-outline" title={venue.venue.address} detail={[venue.venue.city, venue.venue.pincode].filter(Boolean).join(' ')} />
        <Fact icon="wallet-outline" title="How you pay" detail={venue.terms.text} />
      </Facts>
      <View style={styles.links}>
        <TextLink label="Get directions" onPress={() => Linking.openURL(mapsUrl(venue.venue))} />
        {venue.status === 'live' ? (
          <TextLink label="Ask for a site visit" onPress={() => router.push({ pathname: '/(customer)/halls/visit/[id]', params: { id: venue.id, name: venue.name } })} />
        ) : null}
      </View>

      {venue.amenities.length ? (
        <>
          <Section title="Amenities" />
          <View style={styles.amenities}>
            {venue.amenities.map((a) => (
              <View key={a} style={styles.amenity} accessible accessibilityLabel={AMENITY[a].label}>
                <Ionicons name={AMENITY[a].icon} size={16} color={Brand.primarySoft} />
                <Text style={styles.amenityText}>{AMENITY[a].label}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Section title="Halls and sessions" />
      {venue.hallList.map((h) => (
        <HallCard key={h.id} hall={h} onBook={venue.canBook && h.status === 'live' ? () => book(h.id) : undefined} />
      ))}
      {venue.platformFee ? <Text style={styles.small}>{`Plus a ${money(venue.platformFee)} platform fee on each booking.`}</Text> : null}

      {venue.packages.length ? (
        <>
          <Section title="Packages" />
          {venue.packages.map((p) => (
            <PackageCard key={p.id} pkg={p} />
          ))}
        </>
      ) : null}

      {venue.addOns.length ? (
        <>
          <Section title="Add-ons" />
          <Facts>
            {venue.addOns.map((a) => (
              <AddOnLine key={a.id} addOn={a} />
            ))}
          </Facts>
        </>
      ) : null}

      <RefundLine tiers={refundTiers(venue.refunds)} what="the event" />
      <Text style={styles.small}>If the venue cancels, you get everything back.</Text>

      <ListingReviews module="halls" listing={{ type: 'venue', id: venue.id }} business={venue.business.name} rating={venue.rating} />

      {venue.description ? (
        <>
          <Section title="About" />
          <Text style={styles.description}>{venue.description}</Text>
        </>
      ) : null}
    </ScreenContainer>
  );
}

/** One venue: photos, where it is, amenities, each hall with its capacity and session prices, packages, add-ons, payment terms, refunds and reviews. */
export function VenueScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => HallsService.get(token, id), id);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));

  return data ? (
    <VenueView venue={data} />
  ) : (
    <ScreenContainer title="Venue">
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
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.four },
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
  session: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two, flexWrap: 'wrap' },
  sessionName: { ...Typography.caption, fontSize: 14, color: Brand.text },
  price: { ...Typography.caption, fontSize: 14, color: Brand.primarySoft },
  description: { ...Typography.body, lineHeight: 24, color: Brand.textMuted },
});
