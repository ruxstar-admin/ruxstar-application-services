import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { timeText } from '@/features/events/lib/events';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { istDayKey } from '@/lib/booking/days';
import { addDays } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { GymDeskService } from '@/services/gym-service';
import { dateText } from '../lib/gym';

/** How far back the desk can look, in days. */
const LOOK_BACK_DAYS = 30;

function List({ gymId, day }: { gymId: string; day: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => GymDeskService.checkins(token, gymId, day, cursor));
  useRefetchOnFocus(list.refresh);

  if (list.loading) {
    return (
      <View style={styles.skeletons}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={60} radius={14} />
        ))}
      </View>
    );
  }
  if (list.error && !list.items.length) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load check-ins" actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(c) => c.id}
      contentContainerStyle={styles.list}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.4}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      ListEmptyComponent={<EmptyState icon="log-in-outline" title="Nobody checked in" message="Scanned passes and check-ins by hand show up here." />}
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item: c }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${c.customerName}, ${c.plan}, at ${timeText(c.at)}, ${c.method === 'pass' ? 'pass scanned' : 'by hand'}`}
          onPress={() => {
            Feedback.tap();
            router.push({ pathname: '/(customer)/gym-desk/member/[id]', params: { id: c.membershipId } });
          }}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text style={styles.time}>{timeText(c.at)}</Text>
          <View style={styles.text}>
            <Text style={styles.name} numberOfLines={1}>
              {c.customerName}
            </Text>
            <Text style={styles.small} numberOfLines={1}>{`${c.plan} · ${c.method === 'pass' ? 'Pass scanned' : 'By hand'}`}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Brand.textFaint} />
        </Pressable>
      )}
    />
  );
}

/** Who checked in on a day, today first, newest at the top. */
export function DeskCheckinsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [today] = useState(() => istDayKey(Date.now()));
  const [day, setDay] = useState(today);
  const first = addDays(today, -LOOK_BACK_DAYS);

  const step = (n: number) => {
    Feedback.select();
    setDay((d) => addDays(d, n));
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Check-ins" onBack={() => router.back()} />
        <View style={styles.days}>
          <Pressable accessibilityRole="button" accessibilityLabel="The day before" disabled={day <= first} onPress={() => step(-1)} hitSlop={8} style={day <= first && styles.off}>
            <Ionicons name="chevron-back" size={22} color={Brand.text} />
          </Pressable>
          <Text style={styles.day} accessibilityLiveRegion="polite">
            {day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : dateText(day)}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="The day after" disabled={day >= today} onPress={() => step(1)} hitSlop={8} style={day >= today && styles.off}>
            <Ionicons name="chevron-forward" size={22} color={Brand.text} />
          </Pressable>
        </View>
      </View>
      <List key={day} gymId={id} day={day} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  days: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: Spacing.one },
  day: { ...Typography.bodyStrong, fontSize: 16, color: Brand.text },
  off: { opacity: 0.3 },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.two, flexGrow: 1 },
  skeletons: { gap: Spacing.two, paddingHorizontal: Spacing.three },
  footer: { paddingVertical: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  pressed: { opacity: 0.8 },
  time: { ...Typography.bodyStrong, fontSize: 15, color: Brand.primarySoft, minWidth: 64 },
  text: { flex: 1, gap: 2 },
  name: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
});
