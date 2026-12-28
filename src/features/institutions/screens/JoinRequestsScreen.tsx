import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ReasonSheet } from '@/components/ui/ReasonSheet';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Notice } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { periodText } from '@/features/passport/lib/passport';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey, type WriteOptions } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import type { StudentLink } from '@/types/institution';
import { PersonRow } from '../components/PersonRow';
import { ApproveSheet, CorrectionSheet } from '../components/RequestSheets';
import { SearchedList } from '../components/SearchedList';
import { useSearchedList } from '../hooks/use-searched-list';
import { enrolmentBadge, fieldsText, rosterNotice, scopeText } from '../lib/enrolment';
import { dayText, sentence, studentLine } from '../lib/institution';

const FILTERS = [
  { key: 'requested', label: 'Waiting for you' },
  { key: 'correction_requested', label: 'Sent back' },
  { key: 'all', label: 'All' },
] as const;
type Filter = (typeof FILTERS)[number]['key'];
type Answer = 'more' | 'approve' | 'correct' | 'reject';

const linesOf = (r: StudentLink) => {
  const studied = periodText({ startDate: r.enrollmentStart, endDate: r.enrollmentEnd, ongoing: false });
  return [studentLine(r), studied, `Would share: ${scopeText(r.consentScope)}`, `Asked on ${dayText(r.requestedAt)}`];
};

/** Students asking to join, compared with the college's roster. Its verified representatives approve, send back or turn down. */
export function JoinRequestsScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [filter, setFilter] = useState<Filter>('requested');
  const list = useSearchedList<StudentLink, Filter>(filter, (q, status, cursor) => InstitutionService.requests(token, id, { q, status }, cursor));
  const [open, setOpen] = useState<{ request: StudentLink; answer: Answer } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const show = (request: StudentLink, answer: Answer) => {
    setFailure(null);
    setOpen({ request, answer });
  };
  const close = () => setOpen(null);

  const answer = async (request: StudentLink, what: Answer, inputs: unknown, send: (options: WriteOptions) => Promise<StudentLink>) => {
    setBusy(true);
    setFailure(null);
    try {
      const after = await withActionKey(`institution-${what}`, { request: request.id, inputs }, (idempotencyKey) => send({ idempotencyKey }));
      Feedback.success();
      const stays = filter === 'all' && after.status === 'correction_requested';
      list.setItems((prev) => prev.flatMap((r) => (r.id !== request.id ? [r] : stays ? [after] : [])));
      close();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const renderItem = ({ item }: { item: StudentLink }) => {
    const roster = rosterNotice(item.rosterMatch);
    const waiting = item.status === 'requested';
    const badge = enrolmentBadge(item);
    return (
      <View style={styles.item}>
        <PersonRow
          person={item.user}
          lines={linesOf(item)}
          right={waiting ? undefined : <Badge label="Sent back" tone={badge.tone} />}
          onPress={waiting ? undefined : () => show(item, 'more')}
          actions={
            waiting ? (
              <>
                <View style={styles.action}>
                  <PrimaryButton label="Approve" onPress={() => show(item, 'approve')} disabled={item.rosterMatch?.status === 'ambiguous'} />
                </View>
                <View style={styles.action}>
                  <PrimaryButton label="More" variant="outline" onPress={() => show(item, 'more')} />
                </View>
              </>
            ) : undefined
          }
        />
        {waiting && roster ? <Notice tone={roster.tone} text={roster.text} /> : null}
        {!waiting && item.reason ? <Notice text={sentence('You asked them to fix', [fieldsText(item.correctionFields), item.reason].filter(Boolean).join(': '))} /> : null}
      </View>
    );
  };

  const request = open?.request;
  const username = request?.user.username;
  const shared = { loading: busy, failure, onCancel: close };

  return (
    <SearchedList
      title="Join requests"
      intro={<Text style={styles.small}>Approve only people you know study there. Approving ends their link to any other institution.</Text>}
      placeholder="Search by name, username or roll number"
      filters={FILTERS}
      filter={filter}
      onFilter={setFilter}
      list={list}
      renderItem={renderItem}
      empty={
        <EmptyState
          icon="checkmark-done-outline"
          title={filter === 'correction_requested' ? 'None sent back' : 'No one waiting'}
          message={filter === 'correction_requested' ? 'Requests you send back wait here until the student fixes them.' : 'Students who ask to join show up here.'}
        />
      }
    >
      <BottomSheet visible={open?.answer === 'more'} onClose={close} title={request?.user.name}>
        {username ? (
          <ListRow
            icon="person-circle-outline"
            title="View profile"
            onPress={() => {
              close();
              router.push({ pathname: '/(customer)/user/[id]', params: { id: username } });
            }}
          />
        ) : null}
        {request?.status === 'requested' ? (
          <>
            <ListRow icon="create-outline" title="Ask for a correction" subtitle="They fix it and send it again" onPress={() => show(request, 'correct')} />
            <ListRow icon="close-circle-outline" title="Turn down" destructive onPress={() => show(request, 'reject')} />
          </>
        ) : null}
      </BottomSheet>
      {request && open.answer === 'approve' ? (
        <ApproveSheet {...shared} request={request} onApprove={(day) => void answer(request, 'approve', day, (options) => InstitutionService.approve(token, id, request.id, day, options))} />
      ) : null}
      {request && open.answer === 'correct' ? (
        <CorrectionSheet
          {...shared}
          request={request}
          onSend={(reason, fields) => void answer(request, 'correct', { reason, fields }, (options) => InstitutionService.requestCorrection(token, id, request.id, { reason, fields }, options))}
        />
      ) : null}
      <ReasonSheet
        {...shared}
        visible={open?.answer === 'reject'}
        title={`Turn down ${request?.user.name ?? 'this request'}?`}
        message="They get a notification with your reason. They can ask again."
        prompt="Why?"
        placeholder="Like: we couldn’t find this roll number"
        confirmLabel="Turn down"
        onConfirm={(reason) => request && void answer(request, 'reject', reason, (options) => InstitutionService.reject(token, id, request.id, reason, options))}
      />
    </SearchedList>
  );
}

const styles = StyleSheet.create({
  item: { gap: Spacing.two },
  action: { flex: 1 },
  small: { ...Typography.caption, color: Brand.textMuted },
});
