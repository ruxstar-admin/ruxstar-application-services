import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import type { StudentLink } from '@/types/institution';
import { PersonRow } from '../components/PersonRow';
import { dayText, studentLine } from '../lib/institution';

/** Students waiting for an answer, newest first. Its verified representatives approve or turn them down. */
export function JoinRequestsScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [q, setQ] = useState('');
  const term = useDebouncedValue(q.trim(), 300);
  const list = usePaginated((cursor) => InstitutionService.requests(token, id, term, cursor));
  const { setItems, retry } = list;
  useRefetchOnFocus(list.refresh);
  const searched = useRef(term);
  useEffect(() => {
    if (searched.current === term) return;
    searched.current = term;
    retry();
  }, [term, retry]);

  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<StudentLink | null>(null);
  const [reason, setReason] = useState('');

  const answer = useCallback(
    async (request: StudentLink, approve: boolean, why = '') => {
      setBusy(request.id);
      setFailure(null);
      try {
        await withActionKey(approve ? 'institution-approve' : 'institution-reject', { id, request: request.id }, (idempotencyKey) =>
          approve
            ? InstitutionService.approve(token, id, request.id, { idempotencyKey })
            : InstitutionService.reject(token, id, request.id, why, { idempotencyKey }),
        );
        Feedback.success();
        setItems((prev) => prev.filter((r) => r.id !== request.id));
        setRejecting(null);
      } catch (err) {
        Feedback.error();
        setFailure(errorText(err));
      } finally {
        setBusy(null);
      }
    },
    [id, token, setItems],
  );

  const renderItem = useCallback(
    ({ item }: { item: StudentLink }) => (
      <PersonRow
        person={item.user}
        lines={[studentLine(item), `Asked on ${dayText(item.requestedAt)}`]}
        onPress={item.user.username ? () => router.push({ pathname: '/(customer)/user/[id]', params: { id: item.user.username! } }) : undefined}
        actions={
          <>
            <View style={styles.action}>
              <PrimaryButton label="Approve" onPress={() => answer(item, true)} loading={busy === item.id && !rejecting} disabled={busy !== null} />
            </View>
            <View style={styles.action}>
              <PrimaryButton
                label="Turn down"
                variant="outline"
                onPress={() => {
                  setReason('');
                  setFailure(null);
                  setRejecting(item);
                }}
                disabled={busy !== null}
              />
            </View>
          </>
        }
      />
    ),
    [answer, busy, rejecting, router],
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Join requests" onBack={() => router.back()} />
        <Text style={styles.small}>Approve only people you know study there. Approving ends their link to any other institution.</Text>
        <InputField value={q} onChangeText={setQ} placeholder="Search by name, username or roll number" autoCapitalize="none" maxLength={60} />
        {failure && !rejecting ? <ErrorBanner message={failure} /> : null}
      </View>

      {list.loading ? (
        <View style={styles.skeletons}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={132} radius={18} />
          ))}
        </View>
      ) : list.error && !list.items.length ? (
        <EmptyState icon="cloud-offline-outline" title="Could not load the requests" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={(r) => r.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
          ListEmptyComponent={
            term ? (
              <EmptyState icon="search-outline" title="No one matches that" message="Try a name, username or roll number." />
            ) : (
              <EmptyState icon="checkmark-done-outline" title="No one waiting" message="Students who ask to join show up here." />
            )
          }
          ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        />
      )}

      <BottomSheet visible={rejecting !== null} onClose={() => setRejecting(null)} title={`Turn down ${rejecting?.user.name ?? 'this request'}?`}>
        <Text style={styles.message}>They get a notification with your reason. They can ask again.</Text>
        <InputField label="Reason (optional)" value={reason} onChangeText={setReason} placeholder="Like: we couldn’t find this roll number" multiline maxLength={300} showCount />
        {failure ? <ErrorBanner message={failure} /> : null}
        <PrimaryButton label="Turn down" onPress={() => rejecting && answer(rejecting, false, reason.trim())} loading={busy !== null} />
        <PrimaryButton label="Cancel" variant="outline" onPress={() => setRejecting(null)} disabled={busy !== null} />
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { gap: Spacing.three, paddingHorizontal: Spacing.three },
  footer: { paddingVertical: Spacing.three },
  action: { flex: 1 },
  small: { ...Typography.caption, color: Brand.textMuted },
  message: { ...Typography.body, color: Brand.textMuted },
});
