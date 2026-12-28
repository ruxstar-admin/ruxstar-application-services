import type { ReactElement, ReactNode } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import type { useSearchedList } from '../hooks/use-searched-list';

/** A college's people list: header, search, filter chips and rows, with its loading, empty and error states. */
export function SearchedList<T extends { id: string }, F extends string>({
  title,
  intro,
  placeholder,
  filters,
  filter,
  onFilter,
  list,
  renderItem,
  empty,
  children,
}: {
  title: string;
  intro?: ReactNode;
  placeholder: string;
  filters: readonly { key: F; label: string }[];
  filter: F;
  onFilter: (filter: F) => void;
  list: ReturnType<typeof useSearchedList<T, F>>;
  renderItem: (info: { item: T }) => ReactElement;
  empty: ReactElement;
  /** Sheets. */
  children?: ReactNode;
}) {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title={title} onBack={() => router.back()} />
        {intro}
        <InputField value={list.q} onChangeText={list.setQ} placeholder={placeholder} autoCapitalize="none" maxLength={60} />
      </View>
      <View style={styles.filters}>
        <ChoiceChips options={filters} value={filter} onChange={onFilter} secondary />
      </View>
      {list.loading ? (
        <View style={styles.list}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={96} radius={18} />
          ))}
        </View>
      ) : list.error && !list.items.length ? (
        <EmptyState icon="cloud-offline-outline" title="Could not load the list" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
          ListEmptyComponent={list.term ? <EmptyState icon="search-outline" title="No one matches that" message="Try a name or roll number." /> : empty}
          ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        />
      )}
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.two },
  filters: { paddingBottom: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  footer: { paddingVertical: Spacing.three },
});
