import { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { CommunityRow } from '@/features/communities/components/CommunityRow';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { CommunityService } from '@/services/community-service';
import type { Community } from '@/types/community';

/** The Communities box on Messages: the ones you are in, and ways to find or start one. */
export function MyCommunities() {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => CommunityService.mine(token, cursor));
  useRefetchOnFocus(list.refresh);

  const open = useCallback((c: Community) => router.push({ pathname: '/(customer)/community/[id]', params: { id: c.id } }), [router]);
  const renderItem = useCallback(({ item }: { item: Community }) => <CommunityRow community={item} onPress={open} />, [open]);

  const actions = (
    <View>
      <ListRow icon="search-outline" title="Find communities" subtitle="Anyone can read and join one" onPress={() => router.push('/(customer)/community/find')} />
      <ListRow icon="add-circle-outline" title="Start a community" subtitle="You become its admin" onPress={() => router.push('/(customer)/community/new')} />
      <ListRow
        icon="school-outline"
        title="Colleges and schools"
        subtitle="Yours, its clubs, and joining as a student"
        onPress={() => router.push('/(customer)/institution')}
      />
    </View>
  );

  if (list.loading) {
    return (
      <View style={styles.skeletons}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={56} radius={14} />
        ))}
      </View>
    );
  }
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title="Could not load your communities" actionLabel="Try again" onAction={list.retry} />;
  }

  return (
    <FlatList
      data={list.items}
      keyExtractor={(c) => c.id}
      renderItem={renderItem}
      contentContainerStyle={styles.content}
      ListHeaderComponent={actions}
      ListEmptyComponent={
        <EmptyState icon="people-circle-outline" title="No communities yet" message="Join one to read its posts here, or start your own." />
      }
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five },
  skeletons: { padding: Spacing.three, gap: Spacing.three },
  footer: { paddingVertical: Spacing.three },
});
