import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { PassportService } from '@/services/passport-service';
import type { JourneyFilter, PassportSection, PassportVerification } from '@/types/passport';
import { JourneyRow } from '../components/JourneyRow';
import { SECTION_OPTIONS } from '../lib/passport';

const BY_SOURCE = [
  { key: 'all', label: 'Everything' },
  { key: 'self_added', label: 'Self uploaded' },
  { key: 'institution_verified', label: 'Institution verified' },
] as const satisfies readonly { key: 'all' | PassportVerification; label: string }[];
const BY_SECTION = [{ key: 'all' as const, label: 'All sections' }, ...SECTION_OPTIONS];

/** The timeline for one filter; remounted when the filter changes. */
function JourneyList({ filter }: { filter: JourneyFilter }) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => PassportService.journey(token, filter, cursor));
  const privacy = useAsyncResource(() => PassportService.privacy(token));
  useRefetchOnFocus(() => {
    list.refresh();
    privacy.reload();
  });
  const isPublic = privacy.data?.visibility === 'selected';
  const filtered = !!filter.section || !!filter.verification;

  return (
    <FlatList
      data={list.items}
      keyExtractor={(item) => `${item.itemType}-${item.id}`}
      renderItem={({ item, index }) => {
        const year = item.date.slice(0, 4);
        return (
          <JourneyRow
            item={item}
            year={list.items[index - 1]?.date.slice(0, 4) === year ? undefined : year}
            last={index === list.items.length - 1 && !list.hasMore}
            visible={item.shown && (item.itemType === 'record' ? item.status === 'valid' : isPublic)}
          />
        );
      }}
      ListHeaderComponent={list.error && list.items.length && !list.moreFailed ? <ErrorBanner message={errorText(list.error)} onRetry={list.refresh} /> : null}
      ListEmptyComponent={
        list.loading ? (
          <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
        ) : list.error ? (
          <EmptyState icon="cloud-offline-outline" title="Could not load your journey" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
        ) : filtered ? (
          <EmptyState icon="filter-outline" title="Nothing matches" message="Try another filter." />
        ) : (
          <EmptyState
            icon="trail-sign-outline"
            title="Your journey starts here"
            message="Add your studies, work and projects, and they line up here by date."
            actionLabel="Add an entry"
            onAction={() => router.push('/(customer)/passport/entry/new')}
          />
        )
      }
      ListFooterComponent={
        list.loadingMore ? (
          <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
        ) : list.moreFailed ? (
          <ErrorBanner message="Could not load more." onRetry={list.loadMore} />
        ) : null
      }
      onEndReached={list.moreFailed ? undefined : list.loadMore}
      onEndReachedThreshold={0.5}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
    />
  );
}

/** My Journey: your entries and your institutions' records on one timeline, newest first. */
export function JourneyScreen() {
  const router = useRouter();
  const [source, setSource] = useState<(typeof BY_SOURCE)[number]['key']>('all');
  const [section, setSection] = useState<'all' | PassportSection>('all');
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="My Journey" onBack={() => router.back()} />
        <Text style={styles.lead}>Newest first. Records your college issued sit next to what you add yourself.</Text>
      </View>
      <View style={styles.filters}>
        <ChoiceChips options={BY_SOURCE} value={source} onChange={setSource} />
        <ChoiceChips options={BY_SECTION} value={section} onChange={setSection} secondary />
      </View>
      <JourneyList
        key={`${source}-${section}`}
        filter={{ verification: source === 'all' ? undefined : source, section: section === 'all' ? undefined : section }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  top: { paddingHorizontal: Spacing.three },
  lead: { ...Typography.body, color: Brand.textMuted },
  filters: { gap: Spacing.two, paddingVertical: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five },
  footer: { paddingVertical: Spacing.three },
});
