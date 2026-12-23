import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { canRemove, ROLE_LABEL, roleChanges } from '@/features/communities/lib/roles';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { CommunityService } from '@/services/community-service';
import { useAuthStore } from '@/stores/auth-store';
import type { CommunityMember, CommunityRole } from '@/types/community';

/** A community's members, newest first. Its admins change roles and remove people here. */
export function CommunityMembersScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const myId = useAuthStore((s) => s.userId);
  const { id } = useLocalSearchParams<{ id: string }>();
  const community = useAsyncResource(() => CommunityService.get(token, id), id);
  const members = usePaginated((cursor) => CommunityService.members(token, id, cursor));
  const { setItems } = members;
  const admin = community.data?.myRole === 'admin';
  const kind = community.data?.kind ?? 'general';

  const [picked, setPicked] = useState<CommunityMember | null>(null);
  const [removing, setRemoving] = useState<CommunityMember | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const openProfile = useCallback((username: string) => router.push({ pathname: '/(customer)/user/[id]', params: { id: username } }), [router]);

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

  const changeRole = (member: CommunityMember, role: CommunityRole) => {
    setPicked(null);
    run(async () => {
      await CommunityService.setRole(token, id, member.id, role);
      setItems((prev) => prev.map((m) => (m.id === member.id ? { ...m, role } : m)));
    });
  };

  const remove = (member: CommunityMember) =>
    run(async () => {
      await CommunityService.removeMember(token, id, member.id);
      setItems((prev) => prev.filter((m) => m.id !== member.id));
      setRemoving(null);
      community.reload();
    });

  const renderItem = useCallback(
    ({ item }: { item: CommunityMember }) => {
      const me = item.id === myId;
      return (
        <ListRow
          leading={<Avatar name={item.name || item.username} uri={item.avatarUrl} size={40} />}
          title={me ? 'You' : item.name || item.username}
          subtitle={`@${item.username}`}
          right={item.role === 'member' ? undefined : <Badge label={ROLE_LABEL[item.role]} tone="accent" />}
          onPress={me ? undefined : () => (admin ? setPicked(item) : openProfile(item.username))}
        />
      );
    },
    [admin, myId, openProfile],
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Members" onBack={() => router.back()} />
      </View>
      {failure ? (
        <View style={styles.banner}>
          <ErrorBanner message={failure} />
        </View>
      ) : null}

      {members.loading ? (
        <View style={styles.skeletons}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height={48} radius={14} />
          ))}
        </View>
      ) : members.error && members.items.length === 0 ? (
        <EmptyState icon="cloud-offline-outline" title="Could not load the members" actionLabel="Try again" onAction={members.retry} />
      ) : (
        <FlatList
          data={members.items}
          keyExtractor={(m) => m.id}
          renderItem={renderItem}
          contentContainerStyle={styles.content}
          onEndReached={members.loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={members.refreshing} onRefresh={members.refresh} tintColor={Brand.primarySoft} />}
          ListEmptyComponent={<EmptyState icon="people-outline" title="No members" />}
          ListFooterComponent={members.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        />
      )}

      <BottomSheet visible={picked !== null} onClose={() => setPicked(null)} title={picked?.name || picked?.username}>
        {picked ? (
          <>
            <ListRow icon="person-circle-outline" title="View profile" onPress={() => (setPicked(null), openProfile(picked.username))} />
            {roleChanges(picked.role, kind).map((change) => (
              <ListRow
                key={change.role}
                icon={change.role === 'admin' ? 'shield-checkmark-outline' : change.role === 'poster' ? 'create-outline' : 'remove-circle-outline'}
                title={change.title}
                onPress={() => changeRole(picked, change.role)}
              />
            ))}
            {canRemove(picked.role, kind) ? (
              <ListRow
                icon="person-remove-outline"
                title={kind === 'college' ? 'Remove as a student' : 'Remove from community'}
                destructive
                onPress={() => {
                  setPicked(null);
                  setRemoving(picked);
                }}
              />
            ) : (
              <ListRow icon="information-circle-outline" title="A representative" subtitle="Representatives are managed from the college’s Manage tab." />
            )}
          </>
        ) : null}
      </BottomSheet>

      <ConfirmSheet
        visible={removing !== null}
        title="Remove them?"
        message={
          kind === 'college'
            ? `This ends ${removing?.name || removing?.username ? `${removing.name || removing.username}’s` : 'their'} link as its student; they leave its clubs too.`
            : `${removing?.name || removing?.username || 'They'} will no longer be a member. They can join again.`
        }
        confirmLabel="Remove"
        loading={busy}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && remove(removing)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three },
  banner: { paddingHorizontal: Spacing.three },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five },
  skeletons: { padding: Spacing.three, gap: Spacing.three },
  footer: { paddingVertical: Spacing.three },
});
