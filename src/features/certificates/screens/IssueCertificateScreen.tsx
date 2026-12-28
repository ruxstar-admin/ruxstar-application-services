import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { PeoplePicker } from '@/features/institutions/components/PeoplePicker';
import { PersonRow } from '@/features/institutions/components/PersonRow';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CertificateService } from '@/services/certificate-service';
import type { CertificateIssue, CertificatePreview } from '@/types/certificate';
import type { InstitutionPerson } from '@/types/institution';
import { RecordForm } from '../components/RecordForm';
import { RecordBody } from '../components/RecordView';
import { emptyRecord, issueBody, recordErrors } from '../lib/records';

interface Review {
  body: CertificateIssue;
  preview: CertificatePreview;
}

/** Everything the student will get, checked before it is issued. */
function ReviewBody({ review: { body, preview }, photoUrl }: { review: Review; photoUrl?: string }) {
  const p = preview.studentVisible;
  return (
    <>
      {preview.duplicate ? <Notice tone="warning" text="They already have this same record. Issue it again only if you mean to." /> : null}
      <Section title="To" />
      <PersonRow person={preview.recipient} lines={[]} />
      <Section title="What the student sees" />
      <RecordBody
        record={p}
        issuer={preview.issuer.name}
        college={preview.college.name}
        photo={photoUrl ? { url: photoUrl, width: 4, height: 3 } : null}
      />
      <Section title="Document" />
      <ListRow
        icon={p.hasPdf ? 'document-attach-outline' : 'document-outline'}
        title={p.pdfName ?? 'No PDF attached'}
        subtitle={p.hasPdf ? 'Private: opens for the student, your college and people the student shares it with' : undefined}
      />
      {body.internalNotes ? (
        <>
          <Section title="Your college only" />
          <Text style={styles.lead}>{body.internalNotes}</Text>
          <Text style={styles.small}>The student never sees these notes.</Text>
        </>
      ) : null}
    </>
  );
}

/** A verified representative issues a record to one of its students, now or before: fill it in, review it, then issue it. */
export function IssueCertificateScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id, userId, name } = useLocalSearchParams<{ id: string; userId?: string; name?: string }>();
  const issuers = useAsyncResource(() => CertificateService.issuers(token, id).then((p) => p.items), id);
  useRefetchOnFocus(issuers.reload);

  const [draft, setDraft] = useState(() => emptyRecord());
  const [student, setStudent] = useState<InstitutionPerson | null>(userId ? { id: userId, name: name ?? 'Student', username: null, avatarUrl: null } : null);
  const [picking, setPicking] = useState(false);
  const [checked, setChecked] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);

  const list = issuers.data ?? [];
  const issuerId = list.find((i) => i.id === draft.issuerId)?.id ?? list[0]?.id ?? null;
  const full = { ...draft, issuerId, userId: student?.id ?? null };
  const errors = recordErrors(full);
  const shown = checked ? errors : {};

  const run = async (work: () => Promise<void>) => {
    setSaving(true);
    setFailure(null);
    try {
      await work();
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const toReview = () => {
    setChecked(true);
    if (Object.keys(errors).length) {
      Feedback.error();
      return;
    }
    const body = issueBody(full);
    void run(async () => setReview({ body, preview: await CertificateService.preview(token, id, body) }));
  };

  const issue = ({ body }: Review) =>
    run(async () => {
      const made = await withActionKey('certificate-issue', { id, body }, (idempotencyKey) => CertificateService.issue(token, id, body, { idempotencyKey }));
      router.replace({ pathname: '/(customer)/community/college/[id]/certificates/[recordId]', params: { id, recordId: made.id, issued: '1' } });
    });

  if (review) {
    return (
      <ScreenContainer
        title="Review before issuing"
        footer={
          <>
            {failure ? <ErrorBanner message={failure} /> : null}
            <PrimaryButton label={review.preview.duplicate ? 'Issue it again' : 'Issue to Passport'} onPress={() => void issue(review)} loading={saving} />
            <PrimaryButton
              label="Go back and edit"
              variant="outline"
              disabled={saving}
              onPress={() => {
                setFailure(null);
                setReview(null);
              }}
            />
          </>
        }
      >
        <ReviewBody review={review} photoUrl={draft.photo?.url} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      title="Issue a record"
      footer={
        <>
          {checked && Object.keys(errors).length ? <Text style={styles.problem}>{Object.values(errors)[0]}</Text> : null}
          {failure ? <ErrorBanner message={failure} /> : null}
          <PrimaryButton label="Review" onPress={toReview} loading={saving} disabled={!issuers.data || uploading} />
        </>
      }
    >
      <AsyncBoundary loading={issuers.loading} error={issuers.error} hasData={!!issuers.data} onRetry={issuers.reload}>
        <Text style={styles.lead}>It goes to the student’s passport with a credential ID anyone can check. It stays private until they show or share it.</Text>
        <Section title="From" />
        {list.length ? (
          <View style={styles.chips}>
            <ChoiceChips options={list.map((i) => ({ key: i.id, label: i.name }))} value={issuerId ?? ''} onChange={(next) => setDraft((d) => ({ ...d, issuerId: next }))} />
          </View>
        ) : (
          <Notice tone="warning" text="Add an issuer first, like a department or a club." />
        )}
        <TextLink label="Manage issuers" onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/certificates/issuers', params: { id } })} />

        <Section title="To" />
        {student ? (
          <PersonRow person={student} lines={[]} right={<TextLink label="Change" onPress={() => setPicking(true)} />} />
        ) : (
          <PrimaryButton label="Pick a student" variant="outline" onPress={() => setPicking(true)} />
        )}

        <RecordForm institutionId={id} draft={draft} errors={shown} onChange={setDraft} busy={uploading} onBusy={setUploading} />
      </AsyncBoundary>
      <PeoplePicker
        visible={picking}
        institutionId={id}
        title="Pick a student"
        note="Its linked students, then its former ones."
        former
        chosen={student ? [student.id] : []}
        onPick={(person) => {
          setStudent(person);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
  problem: { ...Typography.caption, color: Brand.error },
  chips: { marginHorizontal: -Spacing.three },
});
