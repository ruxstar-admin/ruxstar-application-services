import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ReasonSheet } from '@/components/ui/ReasonSheet';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import { useAuthStore } from '@/stores/auth-store';
import type { Ambassador, AmbassadorApplication, AmbassadorStatus, Institution } from '@/types/institution';
import { PersonRow } from '../components/PersonRow';
import { TermSheet } from '../components/TermSheet';
import { AMBASSADOR_STATUS, ambassadorPlace, backedByMe, backedLine, POSITION_LABEL, POSTS_AND_RUNS_EVENTS } from '../lib/ambassadors';
import { dayIn } from '../lib/enrolment';
import { dayText, sentence } from '../lib/institution';

type Filter = AmbassadorStatus | 'open';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'open', label: 'Open' },
  { key: 'approved', label: 'Ambassadors' },
  { key: 'rejected', label: 'Turned down' },
  { key: 'removed', label: 'Removed' },
];

const applicationLines = (a: AmbassadorApplication, me?: string | null): (string | null)[] => [
  POSITION_LABEL[a.position],
  `${a.pitch ? 'Applied' : 'Picked'} on ${dayText(a.createdAt)}`,
  a.status === 'approved' && a.termEndsAt ? `Term ends ${dayText(a.termEndsAt)}` : null,
  backedLine(a.endorsements, me),
  a.reason && (a.status === 'rejected' || a.status === 'removed') ? sentence('Reason', a.reason) : null,
];

function Holders({ ambassadors }: { ambassadors: Ambassador[] }) {
  const router = useRouter();
  return (
    <View style={styles.block}>
      <Section title="Ambassadors" />
      {ambassadors.length ? (
        ambassadors.map((a) => (
          <PersonRow
            key={a.position}
            person={a.user}
            lines={[POSITION_LABEL[a.position]]}
            onPress={a.user.username ? () => router.push({ pathname: '/(customer)/user/[id]', params: { id: a.user.username! } }) : undefined}
          />
        ))
      ) : (
        <Text style={styles.small}>No one yet. Its representatives choose them.</Text>
      )}
    </View>
  );
}

/** A linked student's applications, withdrawing the open one, and applying for an open position. */
function StudentView({ institution, ambassadors, header }: { institution: Institution; ambassadors: Ambassador[]; header: React.ReactElement }) {
  const router = useRouter();
  const token = useAuthToken();
  const mine = usePaginated(() => InstitutionService.myAmbassador(token, institution.id));
  useRefetchOnFocus(mine.refresh);
  const { setItems } = mine;
  const place = ambassadorPlace(mine.items);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const withdraw = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const after = await withActionKey('ambassador-withdraw', { id: institution.id }, (idempotencyKey) =>
        InstitutionService.withdrawAmbassador(token, institution.id, { idempotencyKey }),
      );
      Feedback.success();
      setItems((prev) => prev.map((a) => (a.id === after.id ? after : a)));
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const top = (
    <View style={styles.block}>
      {header}
      <Holders ambassadors={ambassadors} />
      <Section title="Your applications" />
      {place.holding ? (
        <Notice
          tone="success"
          text={`You are its ${POSITION_LABEL[place.holding.position].toLowerCase()}.${POSTS_AND_RUNS_EVENTS.includes(place.holding.position) ? ' You can post in the college community and run its events.' : ''}`}
        />
      ) : null}
      {place.open ? <Notice text="The college has your application. You’ll get a notification with the answer." /> : null}
      {place.open ? <PrimaryButton label="Withdraw my application" variant="outline" onPress={withdraw} loading={busy} /> : null}
      {place.canApply && !mine.loading ? (
        <PrimaryButton label="Apply to be an ambassador" onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/ambassadors/apply', params: { id: institution.id } })} />
      ) : null}
      {failure ? <ErrorBanner message={failure} /> : null}
    </View>
  );

  return (
    <FlatList
      data={mine.items}
      keyExtractor={(a) => a.id}
      renderItem={({ item }) => (
        <PersonRow person={item.user} lines={applicationLines(item)} right={<Badge label={AMBASSADOR_STATUS[item.status].label} tone={AMBASSADOR_STATUS[item.status].tone} />} />
      )}
      ListHeaderComponent={top}
      ListEmptyComponent={
        mine.loading ? (
          <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
        ) : mine.error ? (
          <ErrorBanner message={errorText(mine.error)} onRetry={mine.retry} />
        ) : (
          <Text style={styles.small}>You haven’t applied yet.</Text>
        )
      }
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={mine.refreshing} onRefresh={mine.refresh} tintColor={Brand.primarySoft} />}
    />
  );
}

/** Its verified representatives read applications and approve or turn them down, and look after who holds a position. */
function RepList({ institution, filter, top }: { institution: Institution; filter: Filter; top: React.ReactElement }) {
  const router = useRouter();
  const token = useAuthToken();
  const me = useAuthStore((s) => s.userId);
  const list = usePaginated((cursor) => InstitutionService.ambassadorApplications(token, institution.id, filter === 'open' ? undefined : filter, cursor));
  useRefetchOnFocus(list.refresh);
  const { setItems } = list;
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ a: AmbassadorApplication; what: 'approve' | 'term' | 'reject' | 'remove' } | null>(null);

  const decide = async (save: () => Promise<AmbassadorApplication>) => {
    if (!asking) return;
    setBusy(asking.a.id);
    setFailure(null);
    try {
      const after = await save();
      Feedback.success();
      setItems((prev) => prev.map((x) => (x.id === after.id ? after : x)));
      setAsking(null);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };
  const close = () => {
    setAsking(null);
    setFailure(null);
  };
  const setTerm = (until: string) =>
    decide(() =>
      asking!.what === 'approve'
        ? withActionKey('ambassador-approve', { id: asking!.a.id, until }, (idempotencyKey) =>
            InstitutionService.approveAmbassador(token, institution.id, asking!.a.id, until, { idempotencyKey }),
          )
        : InstitutionService.setAmbassadorTerm(token, institution.id, asking!.a.id, until),
    );
  const end = (reason: string) => {
    const action = asking?.what === 'reject' ? 'reject' : 'remove';
    return decide(() =>
      withActionKey(`ambassador-${action}`, { id: asking!.a.id, reason }, (idempotencyKey) =>
        InstitutionService.endAmbassador(token, institution.id, asking!.a.id, action, reason, { idempotencyKey }),
      ),
    );
  };

  const endorse = useCallback(
    async (a: AmbassadorApplication) => {
      setBusy(a.id);
      setFailure(null);
      try {
        const after = await withActionKey('ambassador-endorse', { id: a.id }, (idempotencyKey) =>
          InstitutionService.endorseAmbassador(token, institution.id, a.id, { idempotencyKey }),
        );
        Feedback.success();
        setItems((prev) => prev.map((x) => (x.id === after.id ? after : x)));
      } catch (err) {
        Feedback.error();
        setFailure(errorText(err));
      } finally {
        setBusy(null);
      }
    },
    [institution.id, setItems, token],
  );

  return (
    <>
    <FlatList
      data={list.items}
      keyExtractor={(a) => a.id}
      renderItem={({ item }) => (
        <View style={styles.item}>
          <PersonRow
            person={item.user}
            lines={applicationLines(item, me)}
            right={<Badge label={AMBASSADOR_STATUS[item.status].label} tone={AMBASSADOR_STATUS[item.status].tone} />}
            actions={
              item.status === 'applied' ? (
                <>
                  <View style={styles.action}>
                    <PrimaryButton label="Turn down" variant="outline" onPress={() => setAsking({ a: item, what: 'reject' })} disabled={busy !== null} />
                  </View>
                  <View style={styles.action}>
                    <PrimaryButton label="Approve" onPress={() => setAsking({ a: item, what: 'approve' })} disabled={busy !== null} />
                  </View>
                </>
              ) : item.status === 'approved' ? (
                <>
                  <View style={styles.action}>
                    <PrimaryButton label="Change term" variant="outline" onPress={() => setAsking({ a: item, what: 'term' })} disabled={busy !== null} />
                  </View>
                  <View style={styles.action}>
                    <PrimaryButton label="Remove" variant="outline" onPress={() => setAsking({ a: item, what: 'remove' })} disabled={busy !== null} />
                  </View>
                </>
              ) : undefined
            }
          />
          {item.status === 'approved' ? (
            <TextLink
              label="Hand over to another student"
              onPress={() =>
                router.push({
                  pathname: '/(customer)/community/college/[id]/ambassadors/pick',
                  params: { id: institution.id, replaces: item.id, position: item.position, from: item.user.name, holder: item.user.id },
                })
              }
            />
          ) : null}
          {item.pitch ? <Text style={styles.pitch}>{item.pitch}</Text> : null}
          {item.status !== 'applied' ? null : backedByMe(item, me) ? (
            <Text style={styles.small}>You backed it.</Text>
          ) : (
            <TextLink label={busy === item.id ? 'Backing…' : 'Back this application'} onPress={() => busy === null && endorse(item)} />
          )}
        </View>
      )}
      ListHeaderComponent={
        <View style={styles.block}>
          {top}
          {failure && !asking ? <ErrorBanner message={failure} /> : null}
        </View>
      }
      ListEmptyComponent={
        list.loading ? (
          <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
        ) : list.error ? (
          <EmptyState icon="cloud-offline-outline" title="Could not load the applications" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
        ) : (
          <EmptyState icon="star-outline" title={filter === 'open' ? 'No open applications' : 'None here'} message="Its students apply from the college community." />
        )
      }
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
    />
      {asking && (asking.what === 'approve' || asking.what === 'term') ? (
        <TermSheet
          key={asking.a.id}
          title={asking.what === 'approve' ? `Approve ${asking.a.user.name}` : 'Change term'}
          confirmLabel={asking.what === 'approve' ? 'Approve' : 'Save'}
          from={asking.what === 'term' && asking.a.termEndsAt ? dayIn(asking.a.termEndsAt) : undefined}
          loading={busy !== null}
          failure={failure}
          onSave={(until) => void setTerm(until)}
          onCancel={close}
        />
      ) : null}
      <ReasonSheet
        visible={asking?.what === 'reject' || asking?.what === 'remove'}
        title={asking?.what === 'reject' ? 'Turn down this application' : 'Remove from position'}
        prompt={asking?.what === 'reject' ? 'Why are you turning them down? They will see this.' : 'Why are you removing them? They will see this.'}
        placeholder={asking?.what === 'reject' ? 'For example: we already have a campus lead.' : 'For example: they haven’t posted in months.'}
        confirmLabel={asking?.what === 'reject' ? 'Turn down' : 'Remove'}
        loading={busy !== null}
        failure={failure}
        onConfirm={(reason) => void end(reason)}
        onCancel={close}
      />
    </>
  );
}

function RepView({ institution, ambassadors, header }: { institution: Institution; ambassadors: Ambassador[]; header: React.ReactElement }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('open');
  const top = (
    <View style={styles.block}>
      {header}
      <Holders ambassadors={ambassadors} />
      <Section title="Applications" />
      <Text style={styles.small}>Approve or turn down applications, or pick a student yourself. They are told.</Text>
      <PrimaryButton
        label="Pick an ambassador"
        variant="outline"
        onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/ambassadors/pick', params: { id: institution.id } })}
      />
      <View style={styles.chips}>
        <ChoiceChips options={FILTERS} value={filter} onChange={setFilter} secondary />
      </View>
    </View>
  );
  return <RepList key={filter} institution={institution} filter={filter} top={top} />;
}

/** A college's campus ambassadors: its students apply for a position, its representatives decide. */
export function AmbassadorsScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useAsyncResource(async () => {
    const [institution, ambassadors] = await Promise.all([InstitutionService.get(token, id), InstitutionService.ambassadors(token, id)]);
    return { institution, ambassadors: ambassadors.items };
  }, id);
  const rep = data.data?.institution.me.representative === 'verified';
  const student = data.data?.institution.me.student === 'active';

  const header = (
    <Text style={styles.lead}>
      Campus ambassadors speak for {data.data?.institution.name ?? 'the college'} on Ruxstar: a campus lead, community lead, content creator, business lead and event
      lead, one each. Content creators and event leads post in the college community and run its events.
    </Text>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="Campus ambassadors" onBack={() => router.back()} />
      </View>
      <AsyncBoundary loading={data.loading && !data.data} error={data.error} hasData={!!data.data} onRetry={data.reload}>
        {data.data ? (
          rep ? (
            <RepView institution={data.data.institution} ambassadors={data.data.ambassadors} header={header} />
          ) : student ? (
            <StudentView institution={data.data.institution} ambassadors={data.data.ambassadors} header={header} />
          ) : (
            <View style={[styles.list, styles.block]}>
              {header}
              <Holders ambassadors={data.data.ambassadors} />
              <Text style={styles.small}>Its linked students can apply.</Text>
              <TextLink
                label="Open the college community"
                onPress={() =>
                  data.data!.institution.communityId
                    ? router.push({ pathname: '/(customer)/community/[id]', params: { id: data.data!.institution.communityId } })
                    : router.back()
                }
              />
            </View>
          )
        ) : null}
      </AsyncBoundary>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  top: { paddingHorizontal: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  block: { gap: Spacing.three },
  chips: { marginHorizontal: -Spacing.three },
  item: { gap: Spacing.two },
  action: { flex: 1 },
  footer: { paddingVertical: Spacing.three },
  lead: { ...Typography.body, color: Brand.textMuted },
  pitch: { ...Typography.body, color: Brand.text, paddingHorizontal: Spacing.one },
  small: { ...Typography.caption, color: Brand.textMuted },
});
