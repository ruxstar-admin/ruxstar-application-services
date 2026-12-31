import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { CommunityAvatar } from '@/features/communities/components/CommunityRow';
import { AboutTab, ClubsTab, EventsTab, ManageTab } from '@/features/communities/components/CommunityTabs';
import {
  canEditHere,
  canLeave,
  canPost,
  communityLine,
  leaveCopy,
  membersLabel,
  placeIn,
  ROLE_LABEL,
  tabsOf,
  type CommunityTab,
} from '@/features/communities/lib/roles';
import { OpenRequest } from '@/features/institutions/components/OpenRequest';
import { POSITION_LABEL } from '@/features/institutions/lib/ambassadors';
import { turnedDownText } from '@/features/institutions/lib/institution';
import { ShopCover } from '@/features/pod/components/ShopCover';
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
import { InstitutionService } from '@/services/institution-service';
import type { Community } from '@/types/community';
import type { Post } from '@/types/social';

const COVER_WIDTH = 720;

/** The faces of a college or club, right under its profile: its campus ambassadors, or its admins. */
function RunBy({ community }: { community: Community }) {
  const router = useRouter();
  const people =
    community.kind === 'club'
      ? (community.admins ?? []).map((user) => ({ user, role: 'Admin' }))
      : community.ambassadors.map((a) => ({ user: a.user, role: POSITION_LABEL[a.position] }));
  if (!people.length) return null;
  return (
    <View>
      <Section title={community.kind === 'club' ? 'Club admins' : 'Campus ambassadors'} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.faces}>
        {people.map(({ user, role }) => (
          <Pressable
            key={`${user.id}-${role}`}
            accessibilityRole="link"
            accessibilityLabel={`${user.name}, ${role}`}
            style={styles.face}
            onPress={() => router.push({ pathname: '/(customer)/user/[id]', params: { id: user.username ?? user.id } })}
          >
            <Avatar name={user.name} uri={user.avatarUrl ?? undefined} size={52} />
            <Text style={styles.faceName} numberOfLines={1}>
              {user.name}
            </Text>
            <Text style={styles.faceRole} numberOfLines={1}>
              {role}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/**
 * A community: joining (or asking a college to take you), its posts, events, clubs and about, and for a college's
 * representatives, running the college.
 */
export function CommunityScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: CommunityTab }>();
  const { data: community, loading, error, reload, setData } = useAsyncResource(() => CommunityService.get(token, id), id);
  const allPosts = usePaginated((cursor) => CommunityService.posts(token, id, cursor));
  const announcements = usePaginated((cursor) => CommunityService.announcements(token, id, cursor));

  const [picked, setPicked] = useState<CommunityTab | null>(tabParam ?? null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const admin = community?.myRole === 'admin';
  const parentId = community?.parent?.id;
  // A club's heads are chosen by its college's verified representatives, who may not be in the club.
  const parent = useAsyncResource(() => (parentId ? CommunityService.get(token, parentId) : Promise.resolve(null)), parentId ?? '');
  const runsParent = parent.data?.college?.me.representative === 'verified';
  const tabs = community ? tabsOf(community) : [];
  const tab = tabs.some((t) => t.key === picked) ? picked! : 'posts';
  const pinned = tab === 'announcements';
  const posts = pinned ? announcements : allPosts;
  const { setItems } = posts;
  const latest = useLatestPosts(posts.items, posts.loadedAt);
  const items = pinned ? latest.filter((p) => p.announcement) : latest;
  useRefetchOnFocus(() => {
    reload();
    allPosts.refresh();
    announcements.refresh();
  });

  const { toggleLike, toggleSave } = usePostActions();
  const { openMenu, sheets } = usePostMenu({
    onRemoved: (post) => setItems((prev) => prev.filter((p) => p.id !== post.id)),
    canRemove: () => admin,
    canAnnounce: () => admin,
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
      if (community?.college && placeIn(community) === 'asked') {
        // Leaving the community doesn't take back a request sent back for a correction; this does.
        const { institutionId } = community.college;
        await withActionKey('institution-leave', { id: institutionId }, (idempotencyKey) => InstitutionService.leave(token, institutionId, { idempotencyKey }));
        setLeaving(false);
        reload();
        return;
      }
      const after = await withActionKey('community-leave', { id }, (idempotencyKey) => CommunityService.leave(token, id, { idempotencyKey }));
      setLeaving(false);
      // No members left: it closed.
      if (after.memberCount === 0 && after.kind !== 'college') router.back();
      else setData(after);
    });

  const pickMenu = (next: () => void) => {
    setMenuOpen(false);
    next();
  };

  const refresh = () => {
    reload();
    if (tab === 'posts' || pinned) posts.refresh();
  };

  const header = community ? (
    <View>
      <View style={styles.top}>
        {community.college?.cover ? (
          <ShopCover
            photo={{ ...community.college.cover, smaller: community.college.cover.smaller ?? [] }}
            name={community.name}
            width={COVER_WIDTH}
            style={styles.cover}
          />
        ) : null}
        <CommunityAvatar community={community} size={64} />
        <Text style={styles.name}>{community.name}</Text>
        <Text style={styles.line}>{communityLine(community)}</Text>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${membersLabel(community.memberCount)}. See who is in it`}
          hitSlop={8}
          onPress={() => router.push({ pathname: '/(customer)/community/members/[id]', params: { id } })}
        >
          <Text style={styles.link}>{membersLabel(community.memberCount)}</Text>
        </Pressable>
        {community.parent ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`A club of ${community.parent.name}. Open it`}
            hitSlop={8}
            onPress={() => router.push({ pathname: '/(customer)/community/[id]', params: { id: community.parent!.id } })}
          >
            <Text style={styles.link}>A club of {community.parent.name}</Text>
          </Pressable>
        ) : null}
        {community.college?.address ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${community.college.address}. Open in maps`}
            hitSlop={8}
            onPress={() =>
              Linking.openURL(
                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${community.name}, ${community.college!.address}`)}`,
              ).catch(() => undefined)
            }
          >
            <Text style={styles.link}>{community.college.address}</Text>
          </Pressable>
        ) : null}
        {community.myRole ? <Badge label={ROLE_LABEL[community.myRole]} tone={community.myRole === 'member' ? 'neutral' : 'accent'} /> : null}
      </View>
      <RunBy community={community} />
      <Place community={community} busy={busy} onJoin={join} onTakeBack={() => setLeaving(true)} />
      {failure && !leaving ? <ErrorBanner message={failure} /> : null}
      {tabs.length > 1 ? (
        <View style={styles.tabs}>
          <ChoiceChips options={tabs} value={tab} onChange={setPicked} />
        </View>
      ) : null}
    </View>
  ) : (
    <View />
  );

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
        {community && tab === 'events' ? (
          <EventsTab community={community} header={header} onRefresh={refresh} />
        ) : community && tab === 'clubs' ? (
          <ClubsTab community={community} header={header} onRefresh={refresh} />
        ) : community && tab === 'about' ? (
          <AboutTab community={community} header={header} onRefresh={refresh} />
        ) : community && tab === 'manage' ? (
          <ManageTab community={community} header={header} onRefresh={refresh} />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(post) => post.id}
            renderItem={renderItem}
            ListHeaderComponent={header}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            onEndReached={posts.loadMore}
            onEndReachedThreshold={0.6}
            refreshControl={<RefreshControl refreshing={posts.refreshing} onRefresh={refresh} tintColor={Brand.primarySoft} />}
            ListEmptyComponent={
              posts.loading ? (
                <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
              ) : posts.error ? (
                <EmptyState icon="cloud-offline-outline" title="Could not load its posts" actionLabel="Try again" onAction={posts.retry} />
              ) : pinned ? (
                <EmptyState
                  icon="megaphone-outline"
                  title="No announcements yet"
                  message={admin ? 'Post one, or make a post an announcement from its menu.' : 'What its admins pin for everyone shows here.'}
                />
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
        )}
      </AsyncBoundary>

      {community && (tab === 'posts' || pinned) && canPost(community.myRole) ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Post in ${community.name}`}
          style={styles.fab}
          onPress={() => {
            Feedback.press();
            router.push({ pathname: '/(customer)/create-post', params: { communityId: id, communityName: community.name, ...(admin ? { communityAdmin: '1' } : {}) } });
          }}
        >
          <Ionicons name="add" size={28} color={Brand.onAction} />
        </Pressable>
      ) : null}

      <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={community?.name}>
        <ListRow
          icon="people-outline"
          title="Members"
          subtitle={admin ? (community?.kind === 'college' ? 'Who can post, and removing students' : 'Change who can post, make admins, remove people') : undefined}
          onPress={() => pickMenu(() => router.push({ pathname: '/(customer)/community/members/[id]', params: { id } }))}
        />
        {community && canEditHere(community) ? (
          <ListRow
            icon="create-outline"
            title="Edit name and about"
            onPress={() => pickMenu(() => router.push({ pathname: '/(customer)/community/new', params: { id } }))}
          />
        ) : null}
        {community?.parent ? (
          <ListRow
            icon="school-outline"
            title={community.parent.name}
            subtitle="Its college"
            onPress={() => pickMenu(() => router.push({ pathname: '/(customer)/community/[id]', params: { id: community.parent!.id } }))}
          />
        ) : null}
        {runsParent ? (
          <ListRow
            icon="ribbon-outline"
            title="Club heads"
            subtitle="Who runs it, chosen by its college’s representatives"
            onPress={() => pickMenu(() => router.push({ pathname: '/(customer)/community/[id]/heads', params: { id } }))}
          />
        ) : null}
        {community?.kind === 'club' && (runsParent || admin) ? (
          <ListRow
            icon="wallet-outline"
            title="Budget"
            subtitle="What the college gave and what the club spent"
            onPress={() => pickMenu(() => router.push({ pathname: '/(customer)/community/[id]/budget', params: { id } }))}
          />
        ) : null}
        {community?.college?.me.student === 'active' ? (
          <ListRow
            icon="business-outline"
            title="Manage institution access"
            subtitle="What this college can see, and leaving it"
            onPress={() => pickMenu(() => router.push('/(customer)/passport/institutions'))}
          />
        ) : null}
        {community && canLeave(community) ? (
          <ListRow icon="exit-outline" title={copy?.confirm ?? 'Leave'} destructive onPress={() => pickMenu(() => setLeaving(true))} />
        ) : null}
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

/** Under its name: joining, asking a college to take you, a request waiting, or why you can't join. */
function Place({ community, busy, onJoin, onTakeBack }: { community: Community; busy: boolean; onJoin: () => void; onTakeBack: () => void }) {
  const router = useRouter();
  const place = placeIn(community);
  const college = community.college;
  const rejection = college?.me.studentRejection ?? null;

  switch (place) {
    case 'join':
      return (
        <View style={styles.place}>
          <PrimaryButton label="Join" onPress={onJoin} loading={busy} />
        </View>
      );
    case 'club':
      return (
        <View style={styles.place}>
          <PrimaryButton label="Join" onPress={onJoin} loading={busy} />
          <Text style={styles.note}>For {community.parent?.name ?? 'its college'}’s students and representatives.</Text>
        </View>
      );
    case 'ask':
      return (
        <View style={styles.place}>
          {rejection ? <Notice tone="warning" text={turnedDownText(rejection.reason, rejection.at)} /> : null}
          {college?.me.representative === 'verified' ? null : (
            <>
              <PrimaryButton
                label={rejection ? 'Ask again' : 'Join as a student'}
                onPress={() =>
                  router.push({ pathname: '/(customer)/institution/join/[id]', params: { id: college?.institutionId ?? '', community: community.id } })
                }
              />
              <Text style={styles.note}>Its representatives check that you study here before you’re in.</Text>
            </>
          )}
        </View>
      );
    case 'asked':
      return (
        <View style={styles.place}>
          {college ? <OpenRequest institutionId={college.institutionId} community={community.id} /> : null}
          <TextLink muted label="Take back my request" onPress={onTakeBack} />
        </View>
      );
    case 'held':
      return (
        <View style={styles.place}>
          <Notice tone="warning" text="Ruxstar has put this college on hold. No one can join it or its clubs for now." />
        </View>
      );
    default:
      return (
        <View style={styles.place}>
          {college?.status === 'suspended' ? <Notice tone="warning" text="Ruxstar has put this college on hold. No one new can join for now." /> : null}
          {!canPost(community.myRole) ? <Text style={styles.note}>Only its admins and the people they let post can post here.</Text> : null}
        </View>
      );
  }
}

const styles = StyleSheet.create({
  faces: { gap: Spacing.three, paddingVertical: Spacing.two },
  face: { width: 104, alignItems: 'center', gap: 2 },
  faceName: { ...Typography.caption, fontFamily: Typography.bodyStrong.fontFamily, color: Brand.text, textAlign: 'center' },
  faceRole: { ...Typography.caption, color: Brand.textMuted, textAlign: 'center' },
  container: { flex: 1, backgroundColor: Brand.bg },
  headerBar: { paddingHorizontal: Spacing.three },
  top: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two, paddingBottom: Spacing.three },
  cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: 16, overflow: 'hidden', marginBottom: Spacing.two },
  name: { ...Typography.heading, color: Brand.text, textAlign: 'center' },
  line: { ...Typography.caption, color: Brand.textMuted, textAlign: 'center' },
  link: { ...Typography.caption, color: Brand.primarySoft },
  note: { ...Typography.caption, color: Brand.textMuted, textAlign: 'center' },
  place: { gap: Spacing.two, paddingBottom: Spacing.three },
  tabs: { marginHorizontal: -Spacing.three, paddingBottom: Spacing.three },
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
