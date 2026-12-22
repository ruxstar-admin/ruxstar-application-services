import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { plural } from '@/features/stays/lib/stays';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { VendorHallsService } from '@/services/hall-service';
import type { VendorVenue } from '@/types/halls';
import { VENUE_STATUS } from '../lib/halls';

function venueLine(venue: VendorVenue): string {
  if (venue.status === 'draft') return venue.missing.length ? `To do: ${venue.missing[0]}` : 'Ready to publish';
  if (venue.status === 'removed') return 'Taken down by Ruxstar';
  return `${plural(venue.hallList.length, 'hall')} · ${venue.upcoming} ${venue.upcoming === 1 ? 'booking' : 'bookings'} to come`;
}

function VenueRow({ venue, onPress }: { venue: VendorVenue; onPress: () => void }) {
  const status = VENUE_STATUS[venue.status];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${venue.name}, ${status.label}, ${venueLine(venue)}`}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {venue.name}
        </Text>
        <Text style={styles.small} numberOfLines={1}>
          {venue.venue.city}
        </Text>
        <Text style={styles.small}>{venueLine(venue)}</Text>
      </View>
      <Badge label={status.label} tone={status.tone} />
      <Ionicons name="chevron-forward" size={18} color={Brand.textFaint} />
    </Pressable>
  );
}

/** A business's function hall venues and the way to add one. */
export function BusinessVenuesScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = usePaginated(() => VendorHallsService.list(token, id));
  useRefetchOnFocus(list.refresh);
  const create = () => router.push({ pathname: '/(vendor)/businesses/[id]/venues/new', params: { id } });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Venues" onBack={() => router.back()} />
      </View>
      {list.loading ? (
        <View style={styles.skeletons}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={84} radius={18} />
          ))}
        </View>
      ) : list.error && !list.items.length ? (
        <EmptyState icon="cloud-offline-outline" title="Could not load your venues" actionLabel="Try again" onAction={list.retry} />
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={(v) => v.id}
          contentContainerStyle={styles.list}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
          ListEmptyComponent={
            <EmptyState
              icon="business-outline"
              title="No venues yet"
              message="Add your venue, then its halls with their sessions and prices, and any catering packages and add-ons. It’s a draft until you publish it."
              actionLabel="Add a venue"
              onAction={create}
            />
          }
          renderItem={({ item }) => <VenueRow venue={item} onPress={() => router.push({ pathname: '/(vendor)/venues/[id]', params: { id: item.id } })} />}
        />
      )}
      {list.items.length ? (
        <View style={styles.footer}>
          <PrimaryButton label="Add a venue" onPress={create} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.two, flexGrow: 1 },
  skeletons: { gap: Spacing.two, paddingHorizontal: Spacing.three },
  footer: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  pressed: { opacity: 0.8 },
  text: { flex: 1, gap: 2 },
  title: { ...Typography.bodyStrong, fontSize: 16, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
});
