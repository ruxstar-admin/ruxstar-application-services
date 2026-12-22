import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { CommunityMark } from '@/features/communities/components/CommunityRow';
import { canPost, leaveCopy, membersLabel, ROLE_LABEL } from '@/features/communities/lib/roles';
import { PostCard } from '@/features/social/components/PostCard';
import { usePostActions } from '@/features/social/hooks/use-post-actions';
import { usePostMenu } from '@/features/social/hooks/use-post-menu';
import { useLatestPosts } from '@/features/social/stores/feed-store';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { CommunityService } from '@/services/community-service';
import type { Post } from '@/types/social';

/** A community: what it is about, joining and leaving, its posts, and posting for its admins and posters. */
export function CommunityScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: community, loading, error, reload, setData } = useAsyncResource(() => CommunityService.get(token, id), id);
  const posts = usePaginated((cursor) => CommunityService.posts(token, id, cursor));
  const { setItems } = posts;
  const items = useLatestPosts(posts.items, posts.loadedAt);
  useRefetchOnFocus(() => {
    reload();
    posts.refresh();
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const admin = community?.myRole === 'admin';
  const { toggleLike, toggleSave } = usePostActions();
  const { openMenu, sheets } = usePostMenu({
    onRemoved: (post) => setItems((prev) => prev.filter((p) => p.id !== post.id)),
    canRemove: () => admin,
  });
  const openComments = useCallback((post: Post) => router.push({ pathname: '/(customer)/post/[id]', params: { id: post.id } }), [router]);
  const openAuthor = useCallback(
    (post: Post) => !post.mine && router.push({ pathname: '/(customer)/user/[id]', params: { id: post.author.id } }),
    [router],
  );
  const renderItem = useCallback(
    ({ item }: { item: Post }) => (
      <PostCard post={item} onLike={toggleLike} onSave={toggleSave} onOpenComments={openComments} onOpenMenu={openMenu} onOpenAuthor={openAuthor} />
    ),
    [toggleLike, toggleSave, openComments, openMenu, openAuthor],
  );

  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    setFailure(null);
    try {
      await task();
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setFailure(err instanceof ApiError && err.message ? err.message : 'That did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const join = () => run(async () => setData(await withActionKey('community-join', { id }, (idempotencyKey) => CommunityService.join(token, id, { idempotencyKey }))));

  const leave = () =>
    run(async () => {
      const after = await withActionKey('community-leave', { id }, (idempotencyKey) => CommunityService.leave(token, id, { idempotencyKey }));
      setLeaving(false);
      // No members left: it closed.
      if (after.memberCount === 0) router.back();
      else setData(after);
    });

  const pickMenu = (next: () => void) => {
    setMenuOpen(false);
    next();
  };

  const header = community ? (
    <View style={styles.top}>
      <CommunityMark name={community.name} size={64} />
      <Text style={styles.name}>{community.name}</Text>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${membersLabel(community.memberCount)}. See who is in it`}
        hitSlop={8}
        onPress={() => router.push({ pathname: '/(customer)/community/members/[id]', params: { id } })}
      >
        <Text style={styles.members}>{membersLabel(community.memberCount)}</Text>
      </Pressable>
      {community.myRole ? <Badge label={ROLE_LABEL[community.myRole]} tone={community.myRole === 'member' ? 'neutral' : 'accent'} /> : null}
      {community.about ? <Text style={styles.about}>{community.about}</Text> : null}
      {community.institutionId ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="A club of an institution. Open the institution"
          hitSlop={8}
          onPress={() => router.push({ pathname: '/(customer)/institution/[id]', params: { id: community.institutionId! } })}
        >
          <Text style={styles.members}>A club of an institution, for its students and representatives</Text>
        </Pressable>
      ) : null}
      {community.myRole === null ? (
        <View style={styles.join}>
          <PrimaryButton label="Join" onPress={join} loading={busy} />
        </View>
      ) : !canPost(community.myRole) ? (
        <Text style={styles.note}>Only its admins and the people they let post can post here.</Text>
      ) : null}
      {failure ? <ErrorBanner message={failure} /> : null}
    </View>
  ) : null;

  const copy = community ? leaveCopy(community) : null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerBar}>
        <ScreenHeader
          title={community?.name ?? 'Community'}
          onBack={() => router.back()}
          right={
            community ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Community options" hitSlop={12} onPress={() => setMenuOpen(true)}>
                <Ionicons name="ellipsis-horizontal" size={22} color={Brand.text} />
              </Pressable>
            ) : undefined
          }
        />
      </View>

      <AsyncBoundary loading={loading && !community} error={error} hasData={!!community} onRetry={reload}>
        <FlatList
          data={items}
          keyExtractor={(post) => post.id}
          renderItem={renderItem}
          ListHeaderComponent={header}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          onEndReached={posts.loadMore}
          onEndReachedThreshold={0.6}
          refreshControl={
            <RefreshControl
              refreshing={posts.refreshing}
              onRefresh={() => {
                reload();
                posts.refresh();
              }}
              tintColor={Brand.primarySoft}
            />
          }
          ListEmptyComponent={
            posts.loading ? (
              <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
            ) : posts.error ? (
              <EmptyState icon="cloud-offline-outline" title="Could not load its posts" actionLabel="Try again" onAction={posts.retry} />
            ) : (
              <EmptyState
                icon="newspaper-outline"
                title="No posts yet"
                message={canPost(community?.myRole) ? 'Be the first to post here.' : 'Its admins have not posted yet.'}
              />
            )
          }
          ListFooterComponent={posts.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
          removeClippedSubviews
        />
      </AsyncBoundary>

      {community && canPost(community.myRole) ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Post in ${community.name}`}
          style={styles.fab}
          onPress={() => {
            Feedback.press();
            router.push({ pathname: '/(customer)/create-post', params: { communityId: id, communityName: community.name } });
          }}
        >
          <Ionicons name="add" size={28} color={Brand.onAction} />
        </Pressable>
      ) : null}

      <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={community?.name}>
        <ListRow
          icon="people-outline"
          title="Members"
          subtitle={admin ? 'Change who can post, make admins, remove people' : undefined}
          onPress={() => pickMenu(() => router.push({ pathname: '/(customer)/community/members/[id]', params: { id } }))}
        />
        {admin ? (
          <ListRow
            icon="create-outline"
            title="Edit name and about"
            onPress={() => pickMenu(() => router.push({ pathname: '/(customer)/community/new', params: { id } }))}
          />
        ) : null}
        {community?.myRole ? <ListRow icon="exit-outline" title="Leave community" destructive onPress={() => pickMenu(() => setLeaving(true))} /> : null}
      </BottomSheet>

      <ConfirmSheet
        visible={leaving}
        title={copy?.title ?? ''}
        message={failure && leaving ? failure : (copy?.message ?? '')}
        confirmLabel={copy?.confirm ?? 'Leave'}
        loading={busy}
        onCancel={() => {
          setLeaving(false);
          setFailure(null);
        }}
        onConfirm={leave}
      />

      {sheets}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  headerBar: { paddingHorizontal: Spacing.three },
  top: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two, paddingBottom: Spacing.four },
  name: { ...Typography.heading, color: Brand.text, textAlign: 'center' },
  members: { ...Typography.caption, color: Brand.primarySoft },
  about: { ...Typography.body, color: Brand.textMuted, textAlign: 'center' },
  note: { ...Typography.caption, color: Brand.textMuted, textAlign: 'center' },
  join: { alignSelf: 'stretch', marginTop: Spacing.two },
  list: { paddingHorizontal: Spacing.three, paddingBottom: 120 },
  footer: { paddingVertical: Spacing.three },
  fab: {
    position: 'absolute',
    right: Spacing.three,
    bottom: Spacing.five,
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    backgroundColor: Brand.action,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
