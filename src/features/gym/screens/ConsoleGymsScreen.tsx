import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { Card, ListFooter, Row, consoleStyles, errorText } from '@/features/admin/components/parts';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useStatusParam } from '@/features/admin/hooks/use-status-param';
import { ConsoleGymService } from '@/services/gym-service';
import type { ConsoleGym, ConsoleGymFilter, GymStatus } from '@/types/gym';
import { GYM_STATUS, priceFromText } from '../lib/gym';

const STATUSES = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'draft', label: 'Drafts' },
  { key: 'suspended', label: 'Suspended' },
] as const satisfies readonly { key: GymStatus | 'all'; label: string }[];

/** Waits this long after the last keystroke before searching. */
const SEARCH_DELAY_MS = 350;

const summary = (g: ConsoleGym) => [g.business.name, g.city, g.womenOnly ? 'Women only' : null, priceFromText(g)].filter(Boolean).join(' · ');

function Results({ filter }: { filter: ConsoleGymFilter }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => ConsoleGymService.gyms(token, filter, cursor));

  if (list.loading) {
    return (
      <View style={consoleStyles.skeletons}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={68} radius={14} />
        ))}
      </View>
    );
  }
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load gyms" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }

  return (
    <FlatList
      data={list.items}
      keyExtractor={(g) => g.id}
      contentContainerStyle={consoleStyles.list}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={
        <EmptyState
          icon="barbell-outline"
          title="No gyms here"
          message={filter.q ? 'Try another word from the gym’s or the business’s name.' : 'Gyms owners add show up here.'}
        />
      }
      ListFooterComponent={<ListFooter list={list} />}
      renderItem={({ item: g }) => (
        <Card>
          <Row
            name={g.name}
            avatarUrl={g.photo?.url}
            title={g.name}
            subtitle={summary(g)}
            right={<Badge {...GYM_STATUS[g.status]} />}
            onPress={() => router.push({ pathname: '/(admin)/gym/[id]', params: { id: g.id } })}
          />
        </Card>
      )}
    />
  );
}

/** Every gym, newest first, searchable by name and filtered by status. */
export function ConsoleGymsScreen() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useStatusParam<GymStatus>(STATUSES);

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);

  const filter: ConsoleGymFilter = { ...(q ? { q } : {}), ...(status === 'all' ? {} : { status }) };

  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title="Gyms" onBack={() => router.back()} />
      </View>
      <View style={styles.controls}>
        <InputField
          value={text}
          onChangeText={setText}
          placeholder="Gym or business name"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          maxLength={60}
          accessibilityLabel="Search gyms"
        />
        <SegmentedTabs options={STATUSES} value={status} onChange={setStatus} />
      </View>
      <Results key={`${q}|${status}`} filter={filter} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  controls: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
});
