import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card, Section } from '@/features/coaching/components/Parts';
import { PhotoTiles, usePhotoUpload } from '@/features/institutions/components/PhotoPicker';
import { AttachmentField } from '@/features/passport/components/AttachmentField';
import { useAuthToken } from '@/hooks/use-auth-token';
import { CertificateService } from '@/services/certificate-service';
import { DESCRIPTION_MAX, TITLE_MAX } from '../lib/certificates';
import { emptySubject, EVENT_MAX, FEEDBACK_MAX, KIND_OPTIONS, KINDS, PERIOD_MAX, SUBJECTS_MAX, type RecordDraft, type RecordErrors, type SubjectDraft } from '../lib/records';
import { DayField } from './DayField';

/** What a record says, for issuing one and correcting one. `onBusy` is true while a file uploads. */
export function RecordForm({
  institutionId,
  draft,
  errors,
  onChange,
  busy,
  onBusy,
}: {
  institutionId: string;
  draft: RecordDraft;
  errors: RecordErrors;
  onChange: (change: (d: RecordDraft) => RecordDraft) => void;
  busy: boolean;
  onBusy: (busy: boolean) => void;
}) {
  const token = useAuthToken();
  const upload = usePhotoUpload();
  const [withMarks, setWithMarks] = useState(!!draft.score);
  const set = <K extends keyof RecordDraft>(key: K) => (value: RecordDraft[K]) => onChange((d) => ({ ...d, [key]: value }));
  const setSubject = (at: number, change: Partial<SubjectDraft>) =>
    onChange((d) => ({ ...d, subjects: d.subjects.map((s, i) => (i === at ? { ...s, ...change } : s)) }));
  const marksOpen = withMarks || draft.kind === 'marksheet';

  const addPicture = async () => {
    onBusy(true);
    const photo = await upload.pick();
    onBusy(false);
    if (photo) onChange((d) => ({ ...d, photo }));
  };

  return (
    <>
      <Section title="Kind of record" />
      <View style={styles.chips}>
        <ChoiceChips options={KIND_OPTIONS} value={draft.kind} onChange={set('kind')} />
      </View>

      <Section title="The student sees" />
      <InputField label="Title" value={draft.title} onChangeText={set('title')} placeholder={KINDS[draft.kind].example} maxLength={TITLE_MAX} error={errors.title} />
      <InputField label="What it’s for (optional)" value={draft.description} onChangeText={set('description')} multiline maxLength={DESCRIPTION_MAX} showCount />
      <DayField label="Issued on" value={draft.issuedOn} onChange={set('issuedOn')} error={errors.issuedOn} />
      <InputField label="Period (optional)" value={draft.period} onChangeText={set('period')} placeholder="Like Semester 4 or 2025-26" maxLength={PERIOD_MAX} />
      <InputField label="Course or event (optional)" value={draft.eventOrCourse} onChangeText={set('eventOrCourse')} maxLength={EVENT_MAX} />

      {marksOpen ? (
        <>
          <Section title="Marks" />
          <InputField label="Overall score" value={draft.score} onChangeText={set('score')} placeholder="Like 482 or 8.4 CGPA" maxLength={40} error={errors.marks} />
          <View style={styles.pair}>
            <View style={styles.half}>
              <InputField label="Out of" value={draft.maxScore} onChangeText={set('maxScore')} maxLength={40} />
            </View>
            <View style={styles.half}>
              <InputField label="Grade" value={draft.grade} onChangeText={set('grade')} maxLength={20} />
            </View>
          </View>
          <InputField label="Percentage (optional)" value={draft.percentage} onChangeText={set('percentage')} keyboardType="decimal-pad" maxLength={6} error={errors.percentage} />
          {draft.subjects.map((s, i) => (
            <Card key={i}>
              <InputField label={`Subject ${i + 1}`} value={s.name} onChangeText={(name) => setSubject(i, { name })} maxLength={80} />
              <View style={styles.pair}>
                <View style={styles.half}>
                  <InputField label="Score" value={s.score} onChangeText={(score) => setSubject(i, { score })} maxLength={40} />
                </View>
                <View style={styles.half}>
                  <InputField label="Out of" value={s.maxScore} onChangeText={(maxScore) => setSubject(i, { maxScore })} maxLength={40} />
                </View>
                <View style={styles.half}>
                  <InputField label="Grade" value={s.grade} onChangeText={(grade) => setSubject(i, { grade })} maxLength={20} />
                </View>
              </View>
              <TextLink label="Remove subject" muted onPress={() => onChange((d) => ({ ...d, subjects: d.subjects.filter((_, at) => at !== i) }))} />
            </Card>
          ))}
          {errors.subjects ? <ErrorBanner message={errors.subjects} /> : null}
          {draft.subjects.length < SUBJECTS_MAX ? <TextLink label="Add a subject" onPress={() => onChange((d) => ({ ...d, subjects: [...d.subjects, emptySubject] }))} /> : null}
        </>
      ) : (
        <TextLink label="Add marks" onPress={() => setWithMarks(true)} />
      )}

      <Section title="Feedback" />
      <InputField
        label="Feedback for the student (optional)"
        value={draft.feedback}
        onChangeText={set('feedback')}
        placeholder="They read this in their passport"
        multiline
        maxLength={FEEDBACK_MAX}
        showCount
      />

      <Section title="Document" />
      <AttachmentField
        label="PDF (optional)"
        note="Private: only the student, your college and people the student shares it with can open it."
        pdfOnly
        file={draft.pdf ? { ...draft.pdf, contentType: 'application/pdf' } : null}
        send={(file, options) => CertificateService.uploadPdf(token, institutionId, file, options)}
        onChange={(pdf) => onChange((d) => ({ ...d, pdf }))}
        busy={busy}
        onBusy={onBusy}
      />
      <Text style={styles.small}>Picture (optional). It shows with the record wherever the student shows it.</Text>
      <PhotoTiles
        photos={draft.photo ? [{ id: draft.photo.id ?? 'saved', url: draft.photo.url }] : []}
        max={1}
        busy={upload.busy}
        label="Add picture"
        onAdd={() => void addPicture()}
        onRemove={() => onChange((d) => ({ ...d, photo: null }))}
      />
      {upload.failure ? <ErrorBanner message={upload.failure} /> : null}

      <Section title="Your college only" />
      <InputField
        label="Internal notes (optional)"
        value={draft.internalNotes}
        onChangeText={set('internalNotes')}
        placeholder="The student never sees these"
        multiline
        maxLength={FEEDBACK_MAX}
        showCount
      />
    </>
  );
}

const styles = StyleSheet.create({
  chips: { marginHorizontal: -Spacing.three },
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
  small: { ...Typography.caption, color: Brand.textMuted },
});
