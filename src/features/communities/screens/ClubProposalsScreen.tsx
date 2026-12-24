import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { PeoplePicker } from '@/features/institutions/components/PeoplePicker';
import { PersonRow } from '@/features/institutions/components/PersonRow';
import { dayText, sentence } from '@/features/institutions/lib/institution';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CommunityService } from '@/services/community-service';
import type { ClubProposal, ClubProposalStatus, Community } from '@/types/community';
import type { InstitutionPerson } from '@/types/institution';
import { canProposeClub, PROPOSAL_STATUS } from '../lib/roles';

type Filter = ClubProposalStatus | 'all';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'pending', label: 'Waiting' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Turned down' },
  { key: 'all', label: 'All' },
];

function proposalLines(p: ClubProposal, rep: boolean): (string | null)[] {
  return [
    p.about || null,
    rep ? `Proposed by ${p.proposer.name} on ${dayText(p.createdAt)}` : `Proposed on ${dayText(p.createdAt)}`,
    p.status === 'approved' && p.head ? `Run by ${p.head.name}` : null,
    p.status === 'rejected' ? sentence(p.decidedAt ? `Turned down on ${dayText(p.decidedAt)}` : 'Turned down', p.reason) : null,
  ];
}

/** One status of a college's club proposals. Its representatives approve (choosing who runs the club) or turn them down. */
function ProposalList({ community, filter, header }: { community: Community; filter: Filter; header: React.ReactElement }) {
  const router = useRouter();
  const token = useAuthToken();
  const rep = community.college?.me.representative === 'verified';
  const list = usePaginated((cursor) => CommunityService.clubProposals(token, community.id, filter === 'all' ? undefined : filter, cursor));
  const { setItems } = list;
  useRefetchOnFocus(list.refresh);

  const [approving, setApproving] = useState<ClubProposal | null>(null);
  const [head, setHead] = useState<InstitutionPerson | null>(null);
  const [picking, setPicking] = useState(false);
  const [rejecting, setRejecting] = useState<ClubProposal | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const settle = (after: ClubProposal) =>
    setItems((prev) => (filter === 'pending' ? prev.filter((p) => p.id !== after.id) : prev.map((p) => (p.id === after.id ? after : p))));

  const answer = async (proposal: ClubProposal, approve: boolean) => {
    setBusy(true);
    setFailure(null);
    try {
      const headId = head && head.id !== proposal.proposer.id ? head.id : undefined;
      const after = await withActionKey(approve ? 'club-proposal-approve' : 'club-proposal-reject', { id: proposal.id, headId, reason }, (idempotencyKey) =>
        approve
          ? CommunityService.approveProposal(token, community.id, proposal.id, headId, { idempotencyKey })
          : CommunityService.rejectProposal(token, community.id, proposal.id, reason.trim(), { idempotencyKey }),
      );
      Feedback.success();
      settle(after);
      setApproving(null);
      setRejecting(null);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const renderItem = useCallback(
    ({ item }: { item: ClubProposal }) => {
      const status = PROPOSAL_STATUS[item.status];
      return (
        <View style={styles.item}>
          <Text style={styles.name}>{item.name}</Text>
          <PersonRow
            person={rep ? item.proposer : (item.head ?? item.proposer)}
            lines={proposalLines(item, rep)}
            right={<Badge label={status.label} tone={status.tone} />}
            onPress={item.club ? () => router.push({ pathname: '/(customer)/community/[id]', params: { id: item.club!.id } }) : undefined}
            actions={
              rep && item.status === 'pending' ? (
                <>
                  <View style={styles.action}>
                    <PrimaryButton
                      label="Approve"
                      onPress={() => {
                        setFailure(null);
                        setHead(item.proposer);
                        setApproving(item);
                      }}
                    />
                  </View>
                  <View style={styles.action}>
                    <PrimaryButton
                      label="Turn down"
                      variant="outline"
                      onPress={() => {
                        setFailure(null);
                        setReason('');
                        setRejecting(item);
                      }}
                    />
                  </View>
                </>
              ) : undefined
            }
          />
        </View>
      );
    },
    [rep, router],
  );

  return (
    <>
      <FlatList
        data={list.items}
        keyExtractor={(p) => p.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
        ListEmptyComponent={
          list.loading ? (
            <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
          ) : list.error ? (
            <EmptyState icon="cloud-offline-outline" title="Could not load the proposals" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
          ) : (
            <EmptyState
              icon="bulb-outline"
              title={filter === 'pending' ? 'Nothing waiting' : 'No proposals here'}
              message={rep ? 'Clubs its students propose show up here.' : 'Clubs you propose show up here.'}
            />
          )
        }
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      />

      <BottomSheet visible={approving !== null && !picking} onClose={() => setApproving(null)} title={`Approve ${approving?.name ?? 'this club'}?`}>
        <Text style={styles.message}>The club is made now, and its head runs it as its admin. You can change its heads later.</Text>
        {head ? <PersonRow person={head} lines={[head.id === approving?.proposer.id ? 'Proposed it' : 'Chosen by you']} /> : null}
        <TextLink label="Choose someone else to run it" onPress={() => setPicking(true)} />
        {failure ? <ErrorBanner message={failure} /> : null}
        <PrimaryButton label="Approve" onPress={() => approving && answer(approving, true)} loading={busy} />
        <PrimaryButton label="Cancel" variant="outline" onPress={() => setApproving(null)} disabled={busy} />
      </BottomSheet>

      {community.college ? (
        <PeoplePicker
          visible={picking}
          institutionId={community.college.institutionId}
          title="Who runs the club?"
          note="One of its linked students or verified representatives."
          withReps
          chosen={head ? [head.id] : []}
          onPick={(person) => {
            setHead(person);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}

      <BottomSheet visible={rejecting !== null} onClose={() => setRejecting(null)} title={`Turn down ${rejecting?.name ?? 'this club'}?`}>
        <Text style={styles.message}>They get a notification with your reason, and can propose again.</Text>
        <InputField label="Reason (optional)" value={reason} onChangeText={setReason} placeholder="Like: a club like this already runs" multiline maxLength={300} showCount />
        {failure ? <ErrorBanner message={failure} /> : null}
        <PrimaryButton label="Turn down" onPress={() => rejecting && answer(rejecting, false)} loading={busy} />
        <PrimaryButton label="Cancel" variant="outline" onPress={() => setRejecting(null)} disabled={busy} />
      </BottomSheet>
    </>
  );
}

/** A college community's club proposals: its representatives answer them, its students follow their own and propose more. */
export function ClubProposalsScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const community = useAsyncResource(() => CommunityService.get(token, id), id);
  const rep = community.data?.college?.me.representative === 'verified';
  const [filter, setFilter] = useState<Filter | null>(null);
  const shown: Filter = filter ?? (rep ? 'pending' : 'all');

  const header = community.data ? (
    <View style={styles.header}>
      <Text style={styles.small}>
        {rep ? 'Approving makes the club, run by whoever proposed it unless you choose someone else.' : 'Its representatives answer, and you’ll get a notification.'}
      </Text>
      {canProposeClub(community.data) ? (
        <PrimaryButton label="Propose a club" variant="outline" onPress={() => router.push({ pathname: '/(customer)/community/new', params: { propose: id } })} />
      ) : null}
      <View style={styles.chips}>
        <ChoiceChips options={FILTERS} value={shown} onChange={setFilter} secondary />
      </View>
    </View>
  ) : (
    <View />
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="Club proposals" onBack={() => router.back()} />
      </View>
      <AsyncBoundary loading={community.loading && !community.data} error={community.error} hasData={!!community.data} onRetry={community.reload}>
        {community.data ? <ProposalList key={shown} community={community.data} filter={shown} header={header} /> : null}
      </AsyncBoundary>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  top: { paddingHorizontal: Spacing.three },
  header: { gap: Spacing.three, paddingBottom: Spacing.three },
  chips: { marginHorizontal: -Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  item: { gap: Spacing.two },
  name: { ...Typography.bodyStrong, color: Brand.text },
  footer: { paddingVertical: Spacing.three },
  action: { flex: 1 },
  small: { ...Typography.caption, color: Brand.textMuted },
  message: { ...Typography.body, color: Brand.textMuted },
});
