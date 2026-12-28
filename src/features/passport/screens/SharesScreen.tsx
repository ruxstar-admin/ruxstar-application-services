import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { PassportShareService } from '@/services/passport-share-service';
import type { PassportShare } from '@/types/passport';
import { useRevokeShare } from '../hooks/use-revoke-share';
import { isLive, momentText, SHARE_STATUS, shareLine, shareTitle } from '../lib/share';

/** Your temporary links and QR codes. With `revoke`, only those still working, and the way to a college's access. */
export function SharesScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { revoke } = useLocalSearchParams<{ revoke?: string }>();
  const list = usePaginated((cursor) => PassportShareService.list(token, cursor));
  useRefetchOnFocus(list.refresh);
  const { setItems } = list;
  const { ask, sheet } = useRevokeShare((after) => setItems((prev) => prev.map((s) => (s.id === after.id ? after : s))));
  const items = revoke ? list.items.filter(isLive) : list.items;

  const renderItem = ({ item: s }: { item: PassportShare }) => {
    const status = SHARE_STATUS[s.status];
    const when = s.status === 'scheduled' ? `Starts ${momentText(s.startsAt)}` : `${s.status === 'active' ? 'Ends' : 'Ended'} ${momentText(s.revokedAt ?? s.endsAt)}`;
    return (
      <View style={styles.card}>
        <ListRow
          title={shareTitle(s)}
          subtitle={`${when}\n${shareLine(s)}`}
          right={<Badge label={status.label} tone={status.tone} />}
          onPress={() => router.push({ pathname: '/(customer)/passport/shares/[id]', params: { id: s.id } })}
        />
        {isLive(s) ? <TextLink label="Revoke access" onPress={() => ask(s)} /> : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title={revoke ? 'Revoke access' : 'Shared links'} onBack={() => router.back()} />
      </View>
      <FlatList
        data={items}
        keyExtractor={(s) => s.id}
        renderItem={renderItem}
        ListHeaderComponent={
          revoke ? (
            <View style={styles.block}>
              <Text style={styles.lead}>Links and QR codes that still work. Revoking one stops it at once.</Text>
              <ListRow icon="business-outline" title="A college’s access" subtitle="Withdraw it, or leave the college" onPress={() => router.push('/(customer)/passport/institutions')} />
            </View>
          ) : (
            <View style={styles.block}>
              <Text style={styles.lead}>Each link shows only what you picked, and stops by itself when its time is up.</Text>
              <PrimaryButton label="Generate Temporary QR" onPress={() => router.push('/(customer)/passport/shares/new')} />
            </View>
          )
        }
        ListEmptyComponent={
          list.loading ? (
            <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
          ) : list.error ? (
            <EmptyState icon="cloud-offline-outline" title="Could not load your links" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
          ) : (
            <EmptyState icon="link-outline" title={revoke ? 'No link is working now' : 'Nothing shared yet'} message={revoke ? 'Links you make show up here while they work.' : 'Links and QR codes you make show up here.'} />
          )
        }
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      />
      <ConfirmSheet {...sheet} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  top: { paddingHorizontal: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  block: { gap: Spacing.three },
  lead: { ...Typography.body, color: Brand.textMuted },
  card: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.two, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  footer: { paddingVertical: Spacing.three },
});
