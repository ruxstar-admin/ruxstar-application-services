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
import { GROUND_STATUS } from '@/features/turf/lib/turf';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { vendorAppointmentsOf } from '@/services/appointment-service';
import type { ApptModule, VendorPlace } from '@/types/appointments';
import { AUDIENCE, WORDS, type Words } from '../lib/appointments';

function placeLine(place: VendorPlace, words: Words): string {
  if (place.status === 'draft') return place.missing.length ? `To do: ${place.missing[0]}` : 'Ready to publish';
  if (place.status === 'removed') return 'Taken down by Ruxstar';
  return `${plural(place.staffList.length, words.staff)} · ${place.upcoming} ${place.upcoming === 1 ? 'appointment' : 'appointments'} to come`;
}

function PlaceRow({ place, words, onPress }: { place: VendorPlace; words: Words; onPress: () => void }) {
  const status = GROUND_STATUS[place.status];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${place.name}, ${status.label}, ${placeLine(place, words)}`}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {place.name}
        </Text>
        <Text style={styles.small} numberOfLines={1}>
          {[place.audience ? AUDIENCE[place.audience] : null, place.city].filter(Boolean).join(' · ')}
        </Text>
        <Text style={styles.small}>{placeLine(place, words)}</Text>
      </View>
      <Badge label={status.label} tone={status.tone} />
      <Ionicons name="chevron-forward" size={18} color={Brand.textFaint} />
    </Pressable>
  );
}

/** A business's salons or clinics and the way to add one. */
export function BusinessPlacesScreen({ module }: { module: ApptModule }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = usePaginated(() => vendorAppointmentsOf(module).list(token, id));
  useRefetchOnFocus(list.refresh);
  const create = () => router.push({ pathname: '/(vendor)/businesses/[id]/places/[module]/new', params: { id, module } });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title={words.label} onBack={() => router.back()} />
      </View>
      {list.loading ? (
        <View style={styles.skeletons}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={84} radius={18} />
          ))}
        </View>
      ) : list.error && !list.items.length ? (
        <EmptyState icon="cloud-offline-outline" title={`Could not load your ${words.places}`} actionLabel="Try again" onAction={list.retry} />
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
          ListEmptyComponent={
            <EmptyState
              icon={words.icon}
              title={`No ${words.places} yet`}
              message={`Add your ${words.place}, then its ${words.staffs} with their hours and the ${words.services} you offer. It’s a draft until you publish it.`}
              actionLabel={`Add a ${words.place}`}
              onAction={create}
            />
          }
          renderItem={({ item }) => (
            <PlaceRow place={item} words={words} onPress={() => router.push({ pathname: '/(vendor)/places/[module]/[id]', params: { module, id: item.id } })} />
          )}
        />
      )}
      {list.items.length ? (
        <View style={styles.footer}>
          <PrimaryButton label={`Add a ${words.place}`} onPress={create} />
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
