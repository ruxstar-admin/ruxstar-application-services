import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { dayText } from '@/features/institutions/lib/institution';
import { money, rupeeInput } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CommunityService } from '@/services/community-service';
import type { ClubBudget, ClubMoney, Community } from '@/types/community';
import { leftLine, MONEY_KINDS, moneyBody, moneyLine, NOTE_MAX } from '../lib/budget';

function Total({ label, amount }: { label: string; amount: string }) {
  return (
    <View style={styles.total}>
      <Text style={styles.amount}>{amount}</Text>
      <Text style={styles.small}>{label}</Text>
    </View>
  );
}

function Budget({ club, first }: { club: Community; first: ClubBudget }) {
  const token = useAuthToken();
  const [budget, setBudget] = useState(first);
  const lines = usePaginated((cursor) => CommunityService.clubMoney(token, club.id, cursor));
  const { setItems } = lines;
  const [kind, setKind] = useState<ClubMoney['kind']>(first.canGive ? 'budget' : 'spent');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ClubMoney | null>(null);
  const body = moneyBody(kind, amount, note);
  const left = leftLine(budget);

  const run = async (save: () => Promise<ClubBudget>, done: () => void) => {
    setBusy(true);
    setFailure(null);
    try {
      setBudget(await save());
      Feedback.success();
      done();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  };
  const add = () =>
    body &&
    run(
      () => withActionKey('club-money', { id: club.id, body }, (idempotencyKey) => CommunityService.addClubMoney(token, club.id, body, { idempotencyKey })),
      () => {
        setAmount('');
        setNote('');
        lines.refresh();
      },
    );
  const remove = (line: ClubMoney) =>
    run(
      () => CommunityService.removeClubMoney(token, club.id, line.id),
      () => setItems((prev) => prev.filter((x) => x.id !== line.id)),
    );

  return (
    <ScreenContainer title="Budget">
      <Text style={styles.lead}>
        {`${club.parent?.name ?? 'The college'}’s representatives give the budget and the club’s heads write down what they spend. Only they can see this. It is a record: no money moves through Ruxstar.`}
      </Text>
      <View style={[styles.card, styles.totals]}>
        <Total label="Budget" amount={money(budget.budget)} />
        <Total label="Spent" amount={money(budget.spent)} />
        <Total label={left.label} amount={left.amount} />
      </View>

      {budget.canGive ? <ChoiceChips options={MONEY_KINDS} value={kind} onChange={setKind} /> : <Section title="Money spent" />}
      <InputField label="Amount (₹)" value={amount} onChangeText={(t) => setAmount(rupeeInput(t))} keyboardType="decimal-pad" hint="At least ₹1" />
      <InputField
        label="What it is for"
        value={note}
        onChangeText={setNote}
        maxLength={NOTE_MAX}
        placeholder={kind === 'budget' ? 'For example: first term' : 'For example: banners for the tech fest'}
      />
      {failure ? <ErrorBanner message={failure} /> : null}
      <PrimaryButton label={kind === 'budget' ? 'Add to budget' : 'Save spending'} onPress={() => void add()} loading={busy && !removing} disabled={!body || busy} />

      <Section title="Written down" />
      {lines.loading ? (
        <ActivityIndicator color={Brand.primarySoft} />
      ) : lines.error && !lines.items.length ? (
        <ErrorBanner message={errorText(lines.error)} onRetry={lines.retry} />
      ) : lines.items.length ? (
        lines.items.map((line) => (
          <View key={line.id} style={[styles.card, styles.line]}>
            <View style={styles.text}>
              <Text style={styles.note}>{line.note}</Text>
              <Text style={styles.small}>{`${line.kind === 'budget' ? 'Added' : 'Spent'} by ${line.by.name} · ${dayText(line.at)}`}</Text>
              {line.canRemove ? <TextLink muted label="Take off" onPress={() => setRemoving(line)} /> : null}
            </View>
            <Text style={styles.note}>{moneyLine(line)}</Text>
          </View>
        ))
      ) : (
        <Text style={styles.small}>Nothing written down yet.</Text>
      )}
      {lines.hasMore ? <PrimaryButton label="Show more" variant="outline" onPress={lines.loadMore} loading={lines.loadingMore} /> : null}

      <ConfirmSheet
        visible={removing !== null}
        title="Take this off?"
        message={removing ? `${removing.note}, ${money(removing.amount)}. The totals change right away.` : ''}
        confirmLabel="Yes, take it off"
        loading={busy}
        onConfirm={() => removing && void remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </ScreenContainer>
  );
}

/** A club's budget, for its heads and its college's verified representatives. Only a record. */
export function ClubBudgetScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useAsyncResource(async () => {
    const [club, budget] = await Promise.all([CommunityService.get(token, id), CommunityService.budget(token, id)]);
    return { club, budget };
  }, id);
  return data.data ? (
    <Budget club={data.data.club} first={data.data.budget} />
  ) : (
    <ScreenContainer title="Budget">
      {data.error ? (
        <ErrorBanner message={errorText(data.error)} onRetry={data.reload} />
      ) : (
        <AsyncBoundary loading={data.loading} error={null} hasData={false} onRetry={data.reload}>
          <View />
        </AsyncBoundary>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  card: { backgroundColor: Brand.surface, borderRadius: Radius.lg, padding: Spacing.three },
  totals: { flexDirection: 'row', gap: Spacing.three },
  total: { flex: 1, gap: Spacing.one },
  amount: { ...Typography.bodyStrong, color: Brand.text },
  line: { flexDirection: 'row', gap: Spacing.three },
  text: { flex: 1, gap: Spacing.one },
  note: { ...Typography.bodyStrong, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
});
