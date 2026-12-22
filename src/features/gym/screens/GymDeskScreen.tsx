import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { GymDeskService } from '@/services/gym-service';
import type { DeskGym, DeskStats } from '@/types/gym';
import { GYM_STATUS, gymCan } from '../lib/gym';

type Icon = keyof typeof Ionicons.glyphMap;

const TILES: { key: keyof DeskStats; label: string }[] = [
  { key: 'active', label: 'Active members' },
  { key: 'checkinsToday', label: 'Checked in today' },
  { key: 'expiringIn7Days', label: 'Ending in 7 days' },
  { key: 'upcoming', label: 'Starting soon' },
  { key: 'frozenToday', label: 'Frozen today' },
  { key: 'checkinsThisWeek', label: 'Check-ins, last 7 days' },
  { key: 'joinedThisMonth', label: 'Joined this month' },
];

function Stats({ gymId }: { gymId: string }) {
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(() => GymDeskService.stats(token, gymId), `gym-stats|${gymId}`);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  if (!data) {
    return loading ? (
      <Skeleton height={160} radius={18} />
    ) : error ? (
      <Text style={styles.small} onPress={reload}>
        Couldn’t load today’s numbers. Tap to try again.
      </Text>
    ) : null;
  }
  return (
    <View style={styles.grid}>
      {TILES.map((t) => (
        <View key={t.key} style={styles.tile} accessible accessibilityLabel={`${t.label}: ${data[t.key]}`}>
          <Text style={styles.number}>{data[t.key]}</Text>
          <Text style={styles.small}>{t.label}</Text>
        </View>
      ))}
    </View>
  );
}

function Action({ icon, title, subtitle, onPress }: { icon: Icon; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={22} color={Brand.primarySoft} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.small}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Brand.textFaint} />
    </Pressable>
  );
}

function Desk({ gym }: { gym: DeskGym }) {
  const router = useRouter();
  const status = GYM_STATUS[gym.status];
  const go = (pathname: '/(customer)/gym-desk/[id]/scan' | '/(customer)/gym-desk/[id]/members' | '/(customer)/gym-desk/[id]/checkins') =>
    router.push({ pathname, params: { id: gym.id } });
  const canScan = gymCan(gym, 'gym.checkin');
  const canSee = gymCan(gym, 'gym.members');

  return (
    <ScreenContainer
      title="Gym desk"
      footer={canScan && gym.status === 'live' ? <PrimaryButton label="Scan a pass" onPress={() => go('/(customer)/gym-desk/[id]/scan')} /> : undefined}
    >
      <View style={styles.head}>
        <View style={styles.rowText}>
          <Text style={styles.title}>{gym.name}</Text>
          <Text style={styles.small}>{gym.owner ? 'Your gym' : gym.business.name}</Text>
        </View>
        {gym.status === 'live' ? null : <Badge label={status.label} tone={status.tone} />}
      </View>

      {canSee ? <Stats gymId={gym.id} /> : null}

      <View style={styles.rows}>
        {canSee ? <Action icon="people-outline" title="Members" subtitle="Active, ending soon, starting and past members" onPress={() => go('/(customer)/gym-desk/[id]/members')} /> : null}
        {canScan ? <Action icon="log-in-outline" title="Check-ins" subtitle="Who came in today, or on another day" onPress={() => go('/(customer)/gym-desk/[id]/checkins')} /> : null}
        {gym.owner ? (
          <Action icon="settings-outline" title="Gym setup" subtitle="Photos, plans, trainers and hours" onPress={() => router.push({ pathname: '/(vendor)/gyms/[id]', params: { id: gym.id } })} />
        ) : null}
      </View>
    </ScreenContainer>
  );
}

/** One gym's desk: today's numbers, scanning passes, members and check-ins, by what the team member may do. */
export function GymDeskScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => GymDeskService.gyms(token), 'gym-desk');
  const gym = data?.find((g) => g.id === id);
  if (gym) return <Desk gym={gym} />;
  return (
    <ScreenContainer title="Gym desk">
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={4}>
        <EmptyState icon="lock-closed-outline" title="Not your gym" message="You’re not on this gym’s team any more." />
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  head: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  title: { ...Typography.title, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tile: { flexBasis: '47%', flexGrow: 1, gap: 2, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  number: { ...Typography.title, fontSize: 26, color: Brand.text },
  rows: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  rowIcon: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(180,92,242,0.14)' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
});
