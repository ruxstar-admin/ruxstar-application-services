import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import { CommunityRow } from '@/features/communities/components/CommunityRow';
import { InstitutionRow } from '@/features/institutions/components/InstitutionRow';
import { waitingRows } from '@/features/institutions/lib/institution';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { CommunityService } from '@/services/community-service';
import { InstitutionService } from '@/services/institution-service';
import type { Community } from '@/types/community';
import type { InstitutionCard } from '@/types/institution';
import { NewCommunitySheet } from './NewCommunitySheet';

/** The Communities box on Messages: the ones you are in, what waits on Ruxstar or a college, and ways to find or start one. */
export function MyCommunities() {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => CommunityService.mine(token, cursor));
  const institutions = useAsyncResource(() => InstitutionService.mine(token));
  const [starting, setStarting] = useState(false);
  useRefetchOnFocus(() => {
    list.refresh();
    institutions.reload();
  });

  const open = useCallback((c: Community) => router.push({ pathname: '/(customer)/community/[id]', params: { id: c.id } }), [router]);
  const openInstitution = useCallback(
    (i: InstitutionCard) =>
      i.communityId
        ? router.push({ pathname: '/(customer)/community/[id]', params: { id: i.communityId } })
        : router.push({ pathname: '/(customer)/institution/[id]', params: { id: i.id } }),
    [router],
  );
  const renderItem = useCallback(({ item }: { item: Community }) => <CommunityRow community={item} onPress={open} />, [open]);
  const waiting = institutions.data ? waitingRows(institutions.data) : [];

  const actions = (
    <View>
      <ListRow icon="search-outline" title="Find communities" subtitle="Communities, colleges and clubs" onPress={() => router.push('/(customer)/community/find')} />
      <ListRow icon="add-circle-outline" title="New community" subtitle="Start one, or add your college" onPress={() => setStarting(true)} />
      {waiting.length ? (
        <>
          <Section title="Waiting" />
          {waiting.map((w) => (
            <InstitutionRow key={w.key} institution={w.institution} note={w.note} badge={w.badge} onPress={openInstitution} />
          ))}
          <Section title="Yours" />
        </>
      ) : null}
    </View>
  );

  const refresh = () => {
    list.refresh();
    institutions.reload();
  };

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
    <>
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
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={refresh} tintColor={Brand.primarySoft} />}
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      />
      <NewCommunitySheet visible={starting} onClose={() => setStarting(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five },
  skeletons: { padding: Spacing.three, gap: Spacing.three },
  footer: { paddingVertical: Spacing.three },
});
