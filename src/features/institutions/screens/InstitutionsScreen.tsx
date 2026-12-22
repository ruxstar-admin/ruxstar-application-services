import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { ListRow } from '@/components/ui/ListRow';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { InstitutionService } from '@/services/institution-service';
import type { InstitutionCard, InstitutionType, MyInstitutions } from '@/types/institution';
import { InstitutionRow } from '../components/InstitutionRow';
import { cardLine, dayText, REP_STATUS, TYPE_OPTIONS } from '../lib/institution';

const DEBOUNCE_MS = 300;
const TYPES = [{ key: 'all' as const, label: 'All' }, ...TYPE_OPTIONS];

/** Your institution, your open join requests, the ones you represent, and recent requests turned down. */
function Yours({ mine, open }: { mine: MyInstitutions; open: (i: InstitutionCard) => void }) {
  const any = mine.student || mine.requests.length || mine.representing.length || mine.turnedDown.length;
  if (!any) return null;
  return (
    <View>
      <Section title="Yours" />
      {mine.student ? (
        <InstitutionRow
          institution={mine.student.institution}
          note={`Your institution since ${dayText(mine.student.since)}`}
          badge={{ label: 'Student', tone: 'accent' }}
          onPress={open}
        />
      ) : null}
      {mine.requests.map((r) => (
        <InstitutionRow key={r.id} institution={r.institution} note={`You asked to join on ${dayText(r.requestedAt)}`} badge={{ label: 'Asked', tone: 'warning' }} onPress={open} />
      ))}
      {mine.representing.map((r) => (
        <InstitutionRow
          key={r.institution.id}
          institution={r.institution}
          note={`You represent it · ${cardLine(r.institution)}`}
          badge={r.institution.status === 'verified' && r.status === 'verified' ? { label: 'Representative', tone: 'accent' } : REP_STATUS[r.status]}
          onPress={open}
        />
      ))}
      {mine.turnedDown.map((r) => (
        <InstitutionRow
          key={r.id}
          institution={r.institution}
          note={r.reason ? `${r.reason} · ${dayText(r.decidedAt)}` : `Your request was turned down on ${dayText(r.decidedAt)}`}
          badge={{ label: 'Turned down', tone: 'error' }}
          onPress={open}
        />
      ))}
    </View>
  );
}

/** Colleges and schools: yours on top, then verified ones by the start of their name and by type. */
export function InstitutionsScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const [query, setQuery] = useState('');
  const [applied, setApplied] = useState('');
  const [type, setType] = useState<InstitutionType | 'all'>('all');
  const mine = useAsyncResource(() => InstitutionService.mine(token));
  const list = usePaginated((cursor) => InstitutionService.list(token, { q: applied, type: type === 'all' ? undefined : type }, cursor));
  const { retry } = list;
  useRefetchOnFocus(mine.reload);

  useEffect(() => {
    const term = query.trim();
    if (term === applied) return;
    const timer = setTimeout(() => setApplied(term), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, applied]);

  // The first page loads on mount; a new search or type starts over.
  const searched = useRef(`${applied}|${type}`);
  useEffect(() => {
    const next = `${applied}|${type}`;
    if (searched.current === next) return;
    searched.current = next;
    retry();
  }, [applied, type, retry]);

  const open = useCallback((i: InstitutionCard) => router.push({ pathname: '/(customer)/institution/[id]', params: { id: i.id } }), [router]);
  const renderItem = useCallback(({ item }: { item: InstitutionCard }) => <InstitutionRow institution={item} onPress={open} />, [open]);
  const filtered = !!applied || type !== 'all';

  const header = (
    <View>
      {!filtered && mine.data ? <Yours mine={mine.data} open={open} /> : null}
      {!filtered ? (
        <ListRow
          icon="add-circle-outline"
          title="Add your institution"
          subtitle="For its principal, staff or placement officer. Ruxstar checks it first."
          onPress={() => router.push('/(customer)/institution/new')}
        />
      ) : null}
      <Section title={filtered ? 'Results' : 'On Ruxstar'} />
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="Colleges and schools" onBack={() => router.back()} />
        <InputField
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search institutions by name"
          accessory={<Ionicons name="search-outline" size={20} color={Brand.textMuted} />}
        />
      </View>
      <View style={styles.chips}>
        <ChoiceChips options={TYPES} value={type} onChange={setType} secondary />
      </View>

      {list.loading ? (
        <View style={styles.skeletons}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={56} radius={14} />
          ))}
        </View>
      ) : list.error && list.items.length === 0 ? (
        <EmptyState icon="cloud-offline-outline" title="Could not load institutions" actionLabel="Try again" onAction={retry} />
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          ListHeaderComponent={header}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={
            <RefreshControl
              refreshing={list.refreshing}
              onRefresh={() => {
                mine.reload();
                list.refresh();
              }}
              tintColor={Brand.primarySoft}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="school-outline"
              title={applied ? `No institutions start with “${applied}”` : 'No institutions here yet'}
              message="Is yours missing? Its staff can add it."
            />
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
  chips: { paddingBottom: Spacing.two },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five },
  skeletons: { padding: Spacing.three, gap: Spacing.three },
  footer: { paddingVertical: Spacing.three },
});
