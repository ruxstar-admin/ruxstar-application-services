import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Typography } from '@/constants/theme';
import { DayField } from '@/features/certificates/components/DayField';
import { Fact, Facts, Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey, type WriteOptions } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import type { StudentAccess } from '@/types/institution';
import { EnrolmentFacts } from '../components/EnrolmentFacts';
import { PersonRow } from '../components/PersonRow';
import { courseEndProblem, enrolmentBadge } from '../lib/enrolment';
import { countLabel, dayText } from '../lib/institution';

/** A later course end date, with why. */
function ExtendSheet({ current, loading, failure, onCancel, onSave }: { current: string | null; loading: boolean; failure: string | null; onCancel: () => void; onSave: (day: string, reason: string) => void }) {
  const [day, setDay] = useState('');
  const [reason, setReason] = useState('');
  const problem = day ? courseEndProblem(day, current) : null;
  return (
    <BottomSheet visible onClose={onCancel} title={current ? 'Extend the course' : 'Set the course end date'}>
      <Text style={styles.message}>{current ? `It ends on ${dayText(current)} now. Pick a later date.` : 'Your access and revenue share end by themselves on this date.'}</Text>
      <DayField label="New end date" value={day} onChange={setDay} future error={problem ?? undefined} />
      <InputField label="Why?" value={reason} onChangeText={setReason} placeholder="Like: one more semester" multiline maxLength={300} showCount />
      {failure ? <ErrorBanner message={failure} /> : null}
      <PrimaryButton label="Save" onPress={() => onSave(day, reason.trim())} loading={loading} disabled={!day || !!problem || reason.trim().length < 5} />
      <PrimaryButton label="Cancel" variant="outline" onPress={onCancel} disabled={loading} />
    </BottomSheet>
  );
}

function Shared({ data }: { data: StudentAccess['consentedData'] }) {
  const rows = [
    { icon: 'documents-outline' as const, count: data.academicRecordsCount, one: 'academic record', many: 'academic records' },
    { icon: 'trophy-outline' as const, count: data.achievementsCount, one: 'achievement', many: 'achievements' },
    { icon: 'reader-outline' as const, count: data.reviewsCount, one: 'academic review', many: 'academic reviews' },
  ].flatMap((r) => (r.count === null ? [] : [{ ...r, count: r.count }]));
  if (!rows.length) return null;
  return (
    <>
      <Section title="From your college" />
      <Facts>
        {rows.map((r) => (
          <Fact key={r.one} icon={r.icon} title={countLabel(r.count, r.one, r.many)} />
        ))}
      </Facts>
    </>
  );
}

/** A linked student for the college's representatives: only what the student shares, and their course, graduation and removal. */
export function StudentScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const params = useLocalSearchParams<{ id: string; userId: string; name?: string; courseEndAt?: string }>();
  const { id, userId } = params;
  const { data, loading, error, reload } = useAsyncResource(() => InstitutionService.student(token, id, userId), userId);
  useRefetchOnFocus(reload);
  const [open, setOpen] = useState<'extend' | 'graduate' | 'remove' | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [extended, setExtended] = useState<string | null>(null);

  // Withdrawn or run-out consent hides their details, but they are still a student here.
  const closed = !data && error instanceof ApiError && error.kind === 'forbidden' ? errorText(error) : null;
  const link = data?.link;
  const name = link?.user.name ?? params.name ?? 'This student';
  const courseEndAt = extended ?? (link ? link.courseEndAt : (params.courseEndAt ?? null));
  const badge = link ? enrolmentBadge(link) : null;

  const show = (what: NonNullable<typeof open>) => {
    setFailure(null);
    setOpen(what);
  };
  const run = async (what: string, inputs: unknown, send: (options: WriteOptions) => Promise<unknown>, done: () => void) => {
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey(`institution-student-${what}`, { id, userId, inputs }, (idempotencyKey) => send({ idempotencyKey }));
      Feedback.success();
      setOpen(null);
      done();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer title={name}>
      <AsyncBoundary loading={loading} error={closed ? null : error} hasData={!!data || !!closed} onRetry={reload}>
        {closed ? <Notice tone="warning" text={closed} /> : null}
        {data && link ? (
          <>
            <PersonRow
              person={data.consentedData.profile ?? { ...link.user, username: null, avatarUrl: null }}
              lines={[]}
              right={badge ? <Badge label={badge.label} tone={badge.tone} /> : undefined}
              onPress={link.user.username ? () => router.push({ pathname: '/(customer)/user/[id]', params: { id: link.user.username! } }) : undefined}
            />
            <EnrolmentFacts enrolment={link} />
            <Shared data={data.consentedData} />
          </>
        ) : null}
        <View>
          <Section title="Manage" />
          <ListRow
            icon="ribbon-outline"
            title="Issue a record"
            subtitle="Certificate, marksheet, achievement or review"
            onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/certificates/issue', params: { id, userId, name } })}
          />
          <ListRow
            icon="calendar-outline"
            title={courseEndAt ? 'Extend the course' : 'Set the course end date'}
            subtitle={courseEndAt ? `Ends on ${dayText(courseEndAt)}` : 'No end date yet'}
            onPress={() => show('extend')}
          />
          <ListRow icon="school-outline" title="Mark as graduated" subtitle="They become alumni" onPress={() => show('graduate')} />
          <ListRow icon="person-remove-outline" title="Remove from the institution" destructive onPress={() => show('remove')} />
        </View>
      </AsyncBoundary>

      {open === 'extend' ? (
        <ExtendSheet
          current={courseEndAt}
          loading={busy}
          failure={failure}
          onCancel={() => setOpen(null)}
          onSave={(courseEndDate, reason) =>
            void run(
              'extend',
              { courseEndDate, reason },
              async (options) => setExtended((await InstitutionService.extendCourse(token, id, userId, { courseEndDate, reason }, options)).courseEndAt),
              reload,
            )
          }
        />
      ) : null}
      <ConfirmSheet
        visible={open === 'graduate'}
        title={`Mark ${name} as graduated?`}
        message={failure ?? 'They become alumni now. Your access to their details and your revenue share from their new purchases end immediately, and they leave your community and clubs.'}
        confirmLabel="Mark as graduated"
        loading={busy}
        onCancel={() => setOpen(null)}
        onConfirm={() => void run('graduate', null, (options) => InstitutionService.graduate(token, id, userId, options), () => router.back())}
      />
      <ConfirmSheet
        visible={open === 'remove'}
        title={`Remove ${name}?`}
        message={failure ?? 'They become a former student and leave your community and clubs. Your access and revenue share from their new purchases end immediately. They can ask to join again.'}
        confirmLabel="Remove"
        loading={busy}
        onCancel={() => setOpen(null)}
        onConfirm={() => void run('remove', null, (options) => InstitutionService.removeStudent(token, id, userId, options), () => router.back())}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  message: { ...Typography.body, color: Brand.textMuted },
});
