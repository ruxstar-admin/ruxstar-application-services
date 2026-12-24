import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { ListRow } from '@/components/ui/ListRow';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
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

/** The institution's linked students, newest first, searched by name, username or roll number. Its verified representatives remove one here. */
export function StudentsScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [q, setQ] = useState('');
  const term = useDebouncedValue(q.trim(), 300);
  const list = usePaginated((cursor) => InstitutionService.students(token, id, { q: term }, cursor));
  const { setItems, retry } = list;
  useRefetchOnFocus(list.refresh);
  const searched = useRef(term);
  useEffect(() => {
    if (searched.current === term) return;
    searched.current = term;
    retry();
  }, [term, retry]);

  const [picked, setPicked] = useState<StudentLink | null>(null);
  const [removing, setRemoving] = useState<StudentLink | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const remove = async (link: StudentLink) => {
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey('institution-remove-student', { id, user: link.user.id }, (idempotencyKey) =>
        InstitutionService.removeStudent(token, id, link.user.id, { idempotencyKey }),
      );
      Feedback.success();
      setItems((prev) => prev.filter((s) => s.id !== link.id));
      setRemoving(null);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const renderItem = useCallback(
    ({ item }: { item: StudentLink }) => (
      <PersonRow person={item.user} lines={[studentLine(item), item.startAt ? `Linked since ${dayText(item.startAt)}` : null]} onPress={() => setPicked(item)} />
    ),
    [],
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Students" onBack={() => router.back()} />
        <InputField value={q} onChangeText={setQ} placeholder="Search by name, username or roll number" autoCapitalize="none" maxLength={60} />
        {failure && !removing ? <ErrorBanner message={failure} /> : null}
      </View>

      {list.loading ? (
        <View style={styles.skeletons}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={84} radius={18} />
          ))}
        </View>
      ) : list.error && !list.items.length ? (
        <EmptyState icon="cloud-offline-outline" title="Could not load the students" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={(s) => s.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
          ListEmptyComponent={
            term ? (
              <EmptyState icon="search-outline" title="No one matches that" message="Try a name, username or roll number." />
            ) : (
              <EmptyState icon="school-outline" title="No students yet" message="Students you approve show up here." />
            )
          }
          ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        />
      )}

      <BottomSheet visible={picked !== null} onClose={() => setPicked(null)} title={picked?.user.name}>
        {picked?.user.username ? (
          <ListRow
            icon="person-circle-outline"
            title="View profile"
            onPress={() => {
              const username = picked.user.username!;
              setPicked(null);
              router.push({ pathname: '/(customer)/user/[id]', params: { id: username } });
            }}
          />
        ) : null}
        <ListRow
          icon="person-remove-outline"
          title="Remove from the institution"
          destructive
          onPress={() => {
            setFailure(null);
            setRemoving(picked);
            setPicked(null);
          }}
        />
      </BottomSheet>

      <ConfirmSheet
        visible={removing !== null}
        title={`Remove ${removing?.user.name ?? 'them'}?`}
        message={failure && removing ? failure : 'They stop being its linked student and leave its clubs. They can ask to join again.'}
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
  header: { paddingHorizontal: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  skeletons: { gap: Spacing.three, paddingHorizontal: Spacing.three },
  footer: { paddingVertical: Spacing.three },
});
