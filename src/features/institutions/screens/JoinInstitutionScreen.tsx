import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { DetailLine } from '@/components/ui/DetailLine';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Typography } from '@/constants/theme';
import { DayField } from '@/features/certificates/components/DayField';
import { dayOf } from '@/features/certificates/lib/certificates';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { periodText } from '@/features/passport/lib/passport';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CommunityService } from '@/services/community-service';
import { InstitutionService } from '@/services/institution-service';
import { PassportService } from '@/services/passport-service';
import type { Institution, MyEnrolment } from '@/types/institution';
import { correctionText, emptyJoin, joinBody, joinDraftOf, joinErrors, resubmitBody, scopeText, SCOPES, type JoinDraft } from '../lib/enrolment';

interface FormProps {
  institution: Institution;
  /** Your open request there, to change and send again. */
  request: MyEnrolment | null;
  /** The college you are linked to now, when it is another one. */
  elsewhere: string | null;
}

/** The details, then a check of everything before it goes. */
function JoinForm({ institution, request, elsewhere }: FormProps) {
  const router = useRouter();
  const token = useAuthToken();
  const { community } = useLocalSearchParams<{ community?: string }>();
  const [draft, setDraft] = useState<JoinDraft>(() => (request ? joinDraftOf(request) : emptyJoin));
  const [checked, setChecked] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const problems = joinErrors(draft);
  const errors = checked ? problems : {};
  const set = (field: keyof JoinDraft) => (value: string) => setDraft((d) => ({ ...d, [field]: field === 'year' ? value.replace(/\D/g, '') : value }));
  const flagged = (field: string) => (request?.correctionFields.includes(field) ? 'The college asked you to fix this.' : undefined);
  const { id } = institution;

  const review = () => {
    setChecked(true);
    if (Object.keys(problems).length) {
      Feedback.error();
      return;
    }
    setReviewing(true);
  };

  const send = async () => {
    setSaving(true);
    setFailure(null);
    try {
      if (request) {
        const body = resubmitBody(draft);
        await withActionKey('institution-resubmit', { id: request.id, body }, (idempotencyKey) => InstitutionService.resubmit(token, id, request.id, body, { idempotencyKey }));
      } else {
        const body = joinBody(draft);
        await withActionKey(community ? 'community-join' : 'institution-join', { id: community ?? id, body }, (idempotencyKey) =>
          community ? CommunityService.join(token, community, { idempotencyKey }, body).then(() => undefined) : InstitutionService.join(token, id, body, { idempotencyKey }).then(() => undefined),
        );
      }
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const moving = elsewhere ? (
    <Notice
      tone="warning"
      text={`You are linked to ${elsewhere}. If ${institution.name} approves you, that link ends at once, with its access and its revenue share from your new purchases. If it doesn’t, nothing changes there.`}
    />
  ) : null;

  if (reviewing) {
    const studied = periodText({ startDate: draft.enrollmentStart || null, endDate: draft.enrollmentEnd || null, ongoing: false });
    const facts: [string, string][] = [
      ['College', institution.name],
      ['Course', draft.course.trim()],
      ['Batch', draft.batch.trim()],
      ['Year of study', draft.year],
      ['Roll number', draft.rollNo.trim()],
      ['Dates', studied ?? ''],
      ['The college can see', scopeText(draft.scope)],
      ['Until', draft.accessUntil ? dayOf(draft.accessUntil) : 'You leave, or withdraw it'],
    ];
    return (
      <ScreenContainer
        title="Check and send"
        footer={
          <>
            {failure ? <ErrorBanner message={failure} /> : null}
            <PrimaryButton label={request ? 'Send again' : 'Agree and send'} onPress={() => void send()} loading={saving} />
            <PrimaryButton label="Go back and edit" variant="outline" disabled={saving} onPress={() => setReviewing(false)} />
          </>
        }
      >
        {facts.filter(([, value]) => value).map(([label, value]) => (
          <DetailLine key={label} label={label} value={value} />
        ))}
        {moving}
        <Notice text="The college sees nothing until it approves you. While you are linked, it earns a share of what Ruxstar makes from your new purchases; you pay nothing extra." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer title={request ? 'Your request' : 'Ask to join'} footer={<PrimaryButton label="Review" onPress={review} />}>
      <Text style={styles.lead}>
        {`${institution.name}’s representatives check that you study there. Once they approve you, you’re in its community and can join its clubs.`}
      </Text>
      {request?.status === 'correction_requested' ? <Notice tone="warning" text={correctionText(request)} /> : null}
      {moving}
      <InputField label="Course" value={draft.course} onChangeText={set('course')} maxLength={80} placeholder="Like B.Tech CSE or Class 12" error={errors.course} hint={flagged('course')} />
      <InputField label="Batch" value={draft.batch} onChangeText={set('batch')} maxLength={40} placeholder="Like 2023-2027" error={errors.batch} hint={flagged('batch')} />
      <InputField label="Year of study" value={draft.year} onChangeText={set('year')} keyboardType="number-pad" maxLength={2} placeholder="1 to 10" error={errors.year} hint={flagged('year')} />
      <InputField label="Roll number" value={draft.rollNo} onChangeText={set('rollNo')} maxLength={40} autoCapitalize="characters" error={errors.rollNo} hint={flagged('rollNo')} />
      <DayField label="Course started" value={draft.enrollmentStart} onChange={set('enrollmentStart')} future optional error={errors.enrollmentStart} />
      <DayField label="Course ends" value={draft.enrollmentEnd} onChange={set('enrollmentEnd')} future optional error={errors.enrollmentEnd} />
      <Text style={styles.small}>All optional, but colleges match your course, batch and roll number with their records.</Text>

      <Section title="What the college can see" />
      {SCOPES.map((s) => (
        <ToggleRow
          key={s.key}
          title={s.label}
          subtitle={s.detail}
          value={draft.scope.includes(s.key)}
          onValueChange={(on) => setDraft((d) => ({ ...d, scope: on ? [...d.scope, s.key] : d.scope.filter((k) => k !== s.key) }))}
        />
      ))}
      {errors.scope ? <ErrorBanner message={errors.scope} /> : null}
      <DayField label="Stop access after (optional)" value={draft.accessUntil} onChange={set('accessUntil')} future optional error={errors.accessUntil} />
      <Text style={styles.small}>You can withdraw access any time in Manage institution access. Entries you add yourself are never shown to the college.</Text>
    </ScreenContainer>
  );
}

/**
 * Asks to be linked to an institution as its student, with what helps its representatives find you and what they may see;
 * or changes a request still open there. From its college community (`community`), it joins the community, which asks the same.
 */
export function JoinInstitutionScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(async () => {
    const [institution, colleges] = await Promise.all([InstitutionService.get(token, id), PassportService.colleges(token)]);
    return { institution, colleges };
  }, id);

  if (data) {
    const { current, requests } = data.colleges;
    return (
      <JoinForm
        institution={data.institution}
        request={requests.find((r) => r.institution.id === id) ?? null}
        elsewhere={current && current.institution.id !== id ? current.institution.name : null}
      />
    );
  }
  return (
    <ScreenContainer title="Ask to join">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
});
