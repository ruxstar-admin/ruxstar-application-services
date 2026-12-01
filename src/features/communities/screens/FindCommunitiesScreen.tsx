import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { ListRow } from '@/components/ui/ListRow';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { CommunityRow } from '@/features/communities/components/CommunityRow';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { CommunityService } from '@/services/community-service';
import type { Community } from '@/types/community';

const DEBOUNCE_MS = 300;

/** Public communities by the start of their name, newest first; all of them before typing. */
export function FindCommunitiesScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const [query, setQuery] = useState('');
  const [applied, setApplied] = useState('');
  const list = usePaginated((cursor) => CommunityService.search(token, applied, cursor));
  const { retry } = list;

  useEffect(() => {
    const term = query.trim();
    if (term === applied) return;
    const timer = setTimeout(() => setApplied(term), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, applied]);

  // The first page loads on mount; a new search term starts over.
  const searched = useRef(applied);
  useEffect(() => {
    if (searched.current === applied) return;
    searched.current = applied;
    retry();
  }, [applied, retry]);

  const open = useCallback((c: Community) => router.push({ pathname: '/(customer)/community/[id]', params: { id: c.id } }), [router]);
  const renderItem = useCallback(({ item }: { item: Community }) => <CommunityRow community={item} onPress={open} />, [open]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="Find communities" onBack={() => router.back()} />
        <InputField
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search communities by name"
          accessory={<Ionicons name="search-outline" size={20} color={Brand.textMuted} />}
        />
      </View>

      {list.loading ? (
        <View style={styles.skeletons}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={56} radius={14} />
          ))}
        </View>
      ) : list.error && list.items.length === 0 ? (
        <EmptyState icon="cloud-offline-outline" title="Could not search communities" actionLabel="Try again" onAction={retry} />
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={(c) => c.id}
          renderItem={renderItem}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            <View>
              <EmptyState
                icon="people-circle-outline"
                title={applied ? `No communities start with “${applied}”` : 'No communities yet'}
                message="Start one and you become its admin."
              />
              <ListRow icon="add-circle-outline" title="Start a community" onPress={() => router.push('/(customer)/community/new')} />
            </View>
          }
          ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  top: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five },
  skeletons: { padding: Spacing.three, gap: Spacing.three },
  footer: { paddingVertical: Spacing.three },
});
