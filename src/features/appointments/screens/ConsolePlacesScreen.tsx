import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Spacing } from '@/constants/theme';
import { Card, ListFooter, Row, consoleStyles, errorText } from '@/features/admin/components/parts';
import { plural } from '@/features/stays/lib/stays';
import { GROUND_STATUS } from '@/features/turf/lib/turf';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useStatusParam } from '@/features/admin/hooks/use-status-param';
import { consoleAppointmentsOf } from '@/services/appointment-service';
import type { ApptModule, ConsolePlace, ConsolePlaceFilter, PlaceStatus } from '@/types/appointments';
import { WORDS } from '../lib/appointments';

const STATUSES = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'draft', label: 'Drafts' },
  { key: 'removed', label: 'Taken down' },
] as const satisfies readonly { key: PlaceStatus | 'all'; label: string }[];

/** Waits this long after the last keystroke before searching. */
const SEARCH_DELAY_MS = 350;

const summary = (p: ConsolePlace) =>
  [p.business.name, p.city, p.categories.map((c) => c.name).join(', ') || null, plural(p.staff, WORDS[p.module].staff)].filter(Boolean).join(' · ');

function Results({ module, filter }: { module: ApptModule; filter: ConsolePlaceFilter }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const list = usePaginated((cursor) => consoleAppointmentsOf(module).places(token, filter, cursor));

  if (list.loading) {
    return (
      <View style={consoleStyles.skeletons}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={68} radius={14} />
        ))}
      </View>
    );
  }
  if (list.error && list.items.length === 0) {
    return <EmptyState icon="cloud-offline-outline" title={`Could not load ${words.places}`} message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />;
  }

  return (
    <FlatList
      data={list.items}
      keyExtractor={(p) => p.id}
      contentContainerStyle={consoleStyles.list}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={
        <EmptyState
          icon={words.icon}
          title={`No ${words.places} here`}
          message={filter.q ? `Try another word from the ${words.place}’s or the business’s name.` : `${words.Place}s owners add show up here.`}
        />
      }
      ListFooterComponent={<ListFooter list={list} />}
      renderItem={({ item: p }) => (
        <Card>
          <Row
            name={p.name}
            avatarUrl={p.photo?.url}
            title={p.name}
            subtitle={summary(p)}
            right={<Badge {...GROUND_STATUS[p.status]} />}
            onPress={() => router.push({ pathname: '/(admin)/place/[module]/[id]', params: { module, id: p.id } })}
          />
        </Card>
      )}
    />
  );
}

/** Every salon or clinic, newest first, searchable by name and filtered by status. */
export function ConsolePlacesScreen({ module }: { module: ApptModule }) {
  const router = useRouter();
  const words = WORDS[module];
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useStatusParam<PlaceStatus>(STATUSES);

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);

  const filter: ConsolePlaceFilter = { ...(q ? { q } : {}), ...(status === 'all' ? {} : { status }) };

  return (
    <SafeAreaView style={styles.container}>
      <View style={consoleStyles.pad}>
        <ScreenHeader title={words.label} onBack={() => router.back()} />
      </View>
      <View style={styles.controls}>
        <InputField
          value={text}
          onChangeText={setText}
          placeholder={`${words.Place} or business name`}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          maxLength={60}
          accessibilityLabel={`Search ${words.places}`}
        />
        <SegmentedTabs options={STATUSES} value={status} onChange={setStatus} />
      </View>
      <Results key={`${q}|${status}`} module={module} filter={filter} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  controls: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
});
