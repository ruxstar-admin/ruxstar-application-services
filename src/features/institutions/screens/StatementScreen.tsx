import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Divider, PriceLine } from '@/features/coaching/components/Parts';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { InstitutionService } from '@/services/institution-service';
import type { Statement, StatementEntry } from '@/types/institution';
import { amountText, dayText, entryText, monthLabel, signedMoney } from '../lib/institution';

function Entry({ entry }: { entry: StatementEntry }) {
  const clawback = entry.kind === 'clawback';
  const text = entryText(entry);
  return (
    <View style={styles.entry}>
      <View style={styles.entryText}>
        <Text style={styles.strong}>{text.title}</Text>
        <Text style={styles.small}>{text.detail}</Text>
      </View>
      <Text style={[styles.amount, clawback && styles.minus]}>{signedMoney(entry.amount)}</Text>
    </View>
  );
}

function Summary({ statement }: { statement: Statement }) {
  const closed = statement.status === 'closed';
  return (
    <View style={styles.summary}>
      <View style={styles.summaryTop}>
        <Text style={styles.heading}>{monthLabel(statement.month)}</Text>
        <Badge label={closed ? 'Closed' : 'Open'} tone={closed ? 'success' : 'neutral'} />
      </View>
      <Text style={styles.small}>
        {closed && statement.closedAt
          ? `Closed on ${dayText(statement.closedAt)}. Its total moved to the amount ready to be paid.`
          : 'Still open: shares keep coming in until the month ends.'}
        {statement.totals.tickets ? ' Ticket money is ready to be paid as each event ends.' : ''}
      </Text>
      <PriceLine label={statement.totals.tickets ? 'Shares' : `Shares (${statement.totals.count})`} amount={statement.totals.shares} />
      {statement.totals.clawbacks ? <PriceLine label="Taken back after refunds" amount={statement.totals.clawbacks} minus /> : null}
      {statement.totals.tickets ? <PriceLine label="Event tickets" amount={statement.totals.tickets} /> : null}
      <Divider />
      <View style={styles.total}>
        <Text style={styles.strong}>Total</Text>
        <Text style={styles.strong}>{amountText(statement.totals.net)}</Text>
      </View>
    </View>
  );
}

/** One month's shares and refunds, oldest first. Students aren't named. */
export function StatementScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id, month } = useLocalSearchParams<{ id: string; month: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => InstitutionService.statement(token, id, month), `${id}|${month}`);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Statement" onBack={() => router.back()} />
      </View>
      <AsyncBoundary loading={loading && !data} error={error} hasData={!!data} onRetry={reload}>
        {data ? (
          <FlatList
            data={data.entries}
            keyExtractor={(e) => e.id}
            renderItem={({ item }) => <Entry entry={item} />}
            ListHeaderComponent={<Summary statement={data} />}
            ListEmptyComponent={<EmptyState icon="receipt-outline" title="Nothing this month" />}
            contentContainerStyle={styles.list}
            refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={Brand.primarySoft} />}
          />
        ) : null}
      </AsyncBoundary>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.two },
  summary: { gap: Spacing.two, padding: Spacing.three, marginBottom: Spacing.two, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  summaryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  heading: { ...Typography.heading, color: Brand.text },
  total: { flexDirection: 'row', justifyContent: 'space-between' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Brand.border },
  entryText: { flex: 1, gap: 2 },
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  amount: { ...Typography.bodyStrong, fontSize: 15, color: Brand.success },
  minus: { color: Brand.error },
});
