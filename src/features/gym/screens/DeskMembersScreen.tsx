import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { GymDeskService } from '@/services/gym-service';
import type { DeskMembership, MembersView } from '@/types/gym';
import { MEMBERSHIP_STATE, MEMBERS_VIEWS, dayRangeText, daysLeftText, gymCan, planName } from '../lib/gym';

const EMPTY: Record<MembersView, { title: string; message: string }> = {
  active: { title: 'No active members', message: 'Members whose plan is running today show up here, frozen ones too.' },
  expiring: { title: 'Nobody’s ending soon', message: 'Members whose plan ends in the next 7 days show up here, so you can remind them to renew.' },
  upcoming: { title: 'Nobody starting', message: 'Members who paid for a plan that starts later show up here.' },
  expired: { title: 'No past members', message: 'Members whose plan has ended show up here.' },
  all: { title: 'No members yet', message: 'Everyone who joins, cancelled memberships too.' },
};

function MemberRow({ m, today, onPress }: { m: DeskMembership; today: string; onPress: () => void }) {
  const state = MEMBERSHIP_STATE[m.state];
  const lines = [`${planName(m.plan)} · ${dayRangeText(m.startDate, m.endDate)}`, m.checkedInToday ? 'In today' : daysLeftText(m, today), ...(m.offline ? ['Paid at the gym'] : [])];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${m.customer.name}. ${lines.join('. ')}. ${state.label}`}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {m.customer.name}
        </Text>
        {lines.map((l) => (
          <Text key={l} style={styles.small} numberOfLines={1}>
            {l}
          </Text>
        ))}
      </View>
      {m.checkedInToday ? <Ionicons name="checkmark-circle" size={20} color={Brand.success} /> : null}
      <Badge label={state.label} tone={state.tone} />
    </Pressable>
  );
}

function List({ gymId, view }: { gymId: string; view: MembersView }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => GymDeskService.members(token, gymId, view, cursor));
  useRefetchOnFocus(list.refresh);
  const [today] = useState(() => istDayKey(Date.now()));

  if (list.loading) {
    return (
      <View style={styles.skeletons}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={76} radius={18} />
        ))}
      </View>
    );
  }
  if (list.error && !list.items.length) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load members" actionLabel="Try again" onAction={list.retry} />;
  }
  return (
    <FlatList
      data={list.items}
      keyExtractor={(m) => m.id}
      contentContainerStyle={styles.list}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.4}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      ListEmptyComponent={<EmptyState icon="people-outline" title={EMPTY[view].title} message={EMPTY[view].message} />}
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      renderItem={({ item }) => <MemberRow m={item} today={today} onPress={() => router.push({ pathname: '/(customer)/gym-desk/member/[id]', params: { id: item.id } })} />}
    />
  );
}

/** A gym's members by where they stand: running, ending soon, starting later or over. */
export function DeskMembersScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const token = useAuthToken();
  const [view, setView] = useState<MembersView>('active');
  const gyms = useAsyncResource(() => GymDeskService.gyms(token), 'gym-desk');
  const mayAdd = gymCan(gyms.data?.find((g) => g.id === id), 'gym.members');
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Members" onBack={() => router.back()} />
        <SegmentedTabs options={MEMBERS_VIEWS} value={view} onChange={setView} />
        {mayAdd ? <TextLink label="Add a member who paid at the gym" onPress={() => router.push({ pathname: '/(customer)/gym-desk/[id]/add-member', params: { id } })} /> : null}
      </View>
      <List key={view} gymId={id} view={view} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.two, flexGrow: 1 },
  skeletons: { gap: Spacing.two, paddingHorizontal: Spacing.three },
  footer: { paddingVertical: Spacing.three },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  pressed: { opacity: 0.8 },
  text: { flex: 1, gap: 2 },
  title: { ...Typography.bodyStrong, fontSize: 16, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
});
