import { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { plural } from '@/features/stays/lib/stays';
import { GROUND_STATUS } from '@/features/turf/lib/turf';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { appointmentDeskOf } from '@/services/appointment-service';
import type { ApptModule, DeskPlace } from '@/types/appointments';
import { WORDS, type Words } from '../lib/appointments';

function PlaceRow({ place, words, onPress }: { place: DeskPlace; words: Words; onPress: () => void }) {
  const status = GROUND_STATUS[place.status];
  const line = `${plural(place.staff, words.staff)} taking bookings · ${place.owner ? 'Yours' : place.business.name}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${place.name}, ${line}${place.status === 'live' ? '' : `, ${status.label}`}`}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        <Ionicons name={words.icon} size={22} color={Brand.primarySoft} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {place.name}
        </Text>
        <Text style={styles.small} numberOfLines={1}>
          {line}
        </Text>
      </View>
      {place.status === 'live' ? null : <Badge label={status.label} tone={status.tone} />}
      <Ionicons name="chevron-forward" size={18} color={Brand.textFaint} />
    </Pressable>
  );
}

/** The salons or clinics you run, yours or your team's, each opening its day board. */
export function DeskPlacesScreen({ module }: { module: ApptModule }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const { data, loading, error, reload } = useAsyncResource(() => appointmentDeskOf(module).places(token), `${module}-desk`);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title={`${words.Place} desk`} onBack={() => router.back()} />
      </View>
      {loading && !data ? (
        <View style={styles.skeletons}>
          {[0, 1].map((i) => (
            <Skeleton key={i} height={72} radius={18} />
          ))}
        </View>
      ) : error && !data ? (
        <EmptyState icon="cloud-offline-outline" title={`Could not load your ${words.places}`} actionLabel="Try again" onAction={reload} />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={Brand.primarySoft} />}
          ListEmptyComponent={
            <EmptyState
              icon={words.icon}
              title={`No ${words.places} to run`}
              message={`When a ${words.place} owner adds you to their team with ${words.place} permissions, their board shows up here.`}
            />
          }
          renderItem={({ item }) => (
            <PlaceRow place={item} words={words} onPress={() => router.push({ pathname: '/(customer)/appointment-desk/[module]/[id]', params: { module, id: item.id } })} />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.two, flexGrow: 1 },
  skeletons: { gap: Spacing.two, paddingHorizontal: Spacing.three },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  pressed: { opacity: 0.8 },
  icon: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(180,92,242,0.14)' },
  text: { flex: 1, gap: 2 },
  title: { ...Typography.bodyStrong, fontSize: 16, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
});
