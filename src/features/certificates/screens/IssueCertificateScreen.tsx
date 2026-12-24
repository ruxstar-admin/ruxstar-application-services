import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { PeoplePicker } from '@/features/institutions/components/PeoplePicker';
import { PersonRow } from '@/features/institutions/components/PersonRow';
import { PhotoTiles, usePhotoUpload, type UploadedPhoto } from '@/features/institutions/components/PhotoPicker';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CertificateService } from '@/services/certificate-service';
import type { InstitutionPerson } from '@/types/institution';
import { DayField } from '../components/DayField';
import { DESCRIPTION_MAX, issueBody, TITLE_MAX, TITLE_MIN, todayInIndia } from '../lib/certificates';

/** A verified representative issues a certificate from one of the institution's issuers to one of its students, now or before. */
export function IssueCertificateScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const issuers = useAsyncResource(() => CertificateService.issuers(token, id).then((p) => p.items), id);
  useRefetchOnFocus(issuers.reload);
  const upload = usePhotoUpload();

  const [issuerId, setIssuerId] = useState<string | null>(null);
  const [student, setStudent] = useState<InstitutionPerson | null>(null);
  const [picking, setPicking] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [issuedOn, setIssuedOn] = useState(todayInIndia());
  const [picture, setPicture] = useState<UploadedPhoto | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const list = issuers.data ?? [];
  const issuer = list.find((i) => i.id === issuerId)?.id ?? list[0]?.id ?? null;
  const body = issueBody({ issuerId: issuer, userId: student?.id ?? null, title, description, issuedOn, fileId: picture?.id ?? null });

  const submit = async () => {
    if (!body) return;
    setSaving(true);
    setFailure(null);
    try {
      await withActionKey('certificate-issue', { id, body }, (idempotencyKey) => CertificateService.issue(token, id, body, { idempotencyKey }));
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const addPicture = async () => {
    const photo = await upload.pick();
    if (photo) setPicture(photo);
  };

  return (
    <ScreenContainer title="Issue a certificate" footer={<PrimaryButton label="Issue certificate" onPress={() => void submit()} disabled={!body || upload.busy} loading={saving} />}>
      <AsyncBoundary loading={issuers.loading && !issuers.data} error={issuers.error} hasData={!!issuers.data} onRetry={issuers.reload}>
        <Text style={styles.lead}>It gets a credential ID anyone can check, and the student is told. It stays off their profile until they show it.</Text>
        <Section title="From" />
        {list.length ? (
          <ChoiceChips options={list.map((i) => ({ key: i.id, label: i.name }))} value={issuer ?? list[0]!.id} onChange={setIssuerId} />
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

        <Section title="Certificate" />
        <InputField
          label="Title"
          value={title}
          onChangeText={setTitle}
          placeholder="For example, Best volunteer 2026"
          maxLength={TITLE_MAX}
          hint={title.trim().length < TITLE_MIN ? `At least ${TITLE_MIN} characters.` : undefined}
        />
        <InputField label="What it’s for (optional)" value={description} onChangeText={setDescription} multiline maxLength={DESCRIPTION_MAX} showCount />
        <DayField label="Issued on" value={issuedOn} onChange={setIssuedOn} />
        <Section title="Picture (optional)" />
        <Text style={styles.small}>A photo or scan of the printed certificate. PDFs aren’t taken.</Text>
        <PhotoTiles photos={picture ? [picture] : []} max={1} busy={upload.busy} label="Add picture" onAdd={() => void addPicture()} onRemove={() => setPicture(null)} />
        {upload.failure ? <ErrorBanner message={upload.failure} /> : null}
        {failure ? <ErrorBanner message={failure} /> : null}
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
  small: { ...Typography.caption, color: Brand.textMuted, paddingHorizontal: Spacing.one },
});
