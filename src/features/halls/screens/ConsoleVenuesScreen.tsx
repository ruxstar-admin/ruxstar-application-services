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
import { plural } from '@/features/stays/lib/stays';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useStatusParam } from '@/features/admin/hooks/use-status-param';
import { ConsoleHallsService } from '@/services/hall-service';
import type { ConsoleVenue, ConsoleVenueFilter, VenueStatus } from '@/types/halls';
import { VENUE_STATUS } from '../lib/halls';

const STATUSES = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'draft', label: 'Drafts' },
  { key: 'removed', label: 'Taken down' },
] as const satisfies readonly { key: VenueStatus | 'all'; label: string }[];

/** Waits this long after the last keystroke before searching. */
const SEARCH_DELAY_MS = 350;

const summary = (v: ConsoleVenue) => [v.business.name, v.city, plural(v.halls, 'hall'), v.capacity ? `up to ${v.capacity} guests` : null].filter(Boolean).join(' · ');

function Results({ filter }: { filter: ConsoleVenueFilter }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => ConsoleHallsService.venues(token, filter, cursor));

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
    return <EmptyState icon="cloud-offline-outline" title="Could not load venues" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }

  return (
    <FlatList
      data={list.items}
      keyExtractor={(v) => v.id}
      contentContainerStyle={consoleStyles.list}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={
        <EmptyState
          icon="business-outline"
          title="No venues here"
          message={filter.q ? 'Try another word from the venue’s or the business’s name.' : 'Venues owners add show up here.'}
        />
      }
      ListFooterComponent={<ListFooter list={list} />}
      renderItem={({ item: v }) => (
        <Card>
          <Row
            name={v.name}
            avatarUrl={v.photo?.url}
            title={v.name}
            subtitle={summary(v)}
            right={<Badge {...VENUE_STATUS[v.status]} />}
            onPress={() => router.push({ pathname: '/(admin)/venue/[id]', params: { id: v.id } })}
          />
        </Card>
      )}
    />
  );
}

/** Every function hall venue, newest first, searchable by name and filtered by status. */
export function ConsoleVenuesScreen() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useStatusParam<VenueStatus>(STATUSES);

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);

  const filter: ConsoleVenueFilter = { ...(q ? { q } : {}), ...(status === 'all' ? {} : { status }) };

  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title="Function halls" onBack={() => router.back()} />
      </View>
      <View style={styles.controls}>
        <InputField
          value={text}
          onChangeText={setText}
          placeholder="Venue or business name"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          maxLength={60}
          accessibilityLabel="Search venues"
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
