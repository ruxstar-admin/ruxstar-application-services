import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState } from '@/components/ui/EmptyState';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { PassportShareService } from '@/services/passport-share-service';
import type { ShareAccess } from '@/types/passport';
import { actionText, deviceText, momentText } from '../lib/share';

const ICON: Record<ShareAccess['action'], keyof typeof Ionicons.glyphMap> = {
  view: 'eye-outline',
  view_file: 'document-outline',
  download_file: 'download-outline',
  denied_download: 'ban-outline',
};

/** Who opened your shares, newest first: one of them with `shareId`, all of them without. `header` scrolls above it. */
export function AccessList({ shareId, header, nameOf }: { shareId?: string; header?: ReactElement; nameOf?: (itemId: string) => string | undefined }) {
  const token = useAuthToken();
  const list = usePaginated((cursor) => PassportShareService.history(token, shareId, cursor));
  useRefetchOnFocus(list.refresh);
  return (
    <FlatList
      data={list.items}
      keyExtractor={(a) => a.id}
      renderItem={({ item: a }) => {
        const file = a.itemId ? nameOf?.(a.itemId) : undefined;
        return (
          <View style={styles.row} accessible>
            <Ionicons name={ICON[a.action]} size={20} color={a.action === 'denied_download' ? Brand.warning : Brand.primarySoft} />
            <View style={styles.text}>
              <Text style={styles.who}>{a.viewerName ?? 'Someone not signed in'}</Text>
              <Text style={styles.small}>{[actionText(a), file].filter(Boolean).join(': ')}</Text>
              <Text style={styles.small}>{[momentText(a.at), deviceText(a.userAgent)].filter(Boolean).join(' · ')}</Text>
            </View>
          </View>
        );
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        list.loading ? (
          <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
        ) : list.error ? (
          <EmptyState icon="cloud-offline-outline" title="Could not load the history" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
        ) : (
          <EmptyState icon="time-outline" title="No one has opened it yet" message="Every time someone opens a link or QR code you made, it shows up here." />
        )
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.two, flexGrow: 1 },
  row: { flexDirection: 'row', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  text: { flex: 1, gap: 2 },
  who: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  footer: { paddingVertical: Spacing.three },
});
