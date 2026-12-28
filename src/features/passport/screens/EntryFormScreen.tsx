import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { DayField } from '@/features/certificates/components/DayField';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { PassportService } from '@/services/passport-service';
import type { PassportAttachment, PassportEntry, PassportEntryPatch, PassportFile } from '@/types/passport';
import { AttachmentField } from '../components/AttachmentField';
import {
  changedFields,
  DESCRIPTION_MAX,
  draftErrors,
  draftOf,
  emptyDraft,
  fieldsOf,
  isSection,
  LINE_MAX,
  SECTION_OPTIONS,
  SECTIONS,
  TITLE_MAX,
  URL_MAX,
  type EntryDraft,
} from '../lib/passport';

/** The one already saved with the entry, or one just uploaded, which has an id. */
type FormFile = PassportAttachment | PassportFile;

const newFileId = (file: FormFile | null) => (file && 'id' in file ? file.id : undefined);

/** Adds an entry, or edits `entry`. What is wrong shows after the first try to save. */
function EntryForm({ entry, start }: { entry?: PassportEntry; start: EntryDraft }) {
  const router = useRouter();
  const token = useAuthToken();
  const [draft, setDraft] = useState(start);
  const [file, setFile] = useState<FormFile | null>(entry?.attachment ?? null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checked, setChecked] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const set = (patch: Partial<EntryDraft>) => setDraft((prev) => ({ ...prev, ...patch }));
  const problems = draftErrors(draft);
  const errors = checked ? problems : {};
  const names = SECTIONS[draft.section].fields;

  const save = async () => {
    setChecked(true);
    setFailure(null);
    if (Object.keys(problems).length) {
      Feedback.error();
      setFailure('Check the fields marked in red.');
      return;
    }
    const fields = fieldsOf(draft);
    const attachmentId = newFileId(file);
    setSaving(true);
    try {
      if (entry) {
        const patch: PassportEntryPatch = { ...changedFields(entry, fields), ...(attachmentId ? { attachmentId } : !file && entry.attachment ? { attachmentId: null } : {}) };
        if (Object.keys(patch).length) {
          await withActionKey(`passport.edit.${entry.id}`, patch, (idempotencyKey) => PassportService.update(token, entry.id, patch, { idempotencyKey }));
        }
      } else {
        const body = { ...fields, ...(attachmentId ? { attachmentId } : {}) };
        await withActionKey('passport.add', body, (idempotencyKey) => PassportService.add(token, body, { idempotencyKey }));
      }
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
      setSaving(false);
    }
  };

  return (
    <ScreenContainer
      title={entry ? 'Edit entry' : 'Add to passport'}
      footer={
        <>
          {failure ? <ErrorBanner message={failure} /> : null}
          <PrimaryButton label={uploading ? 'Uploading file…' : entry ? 'Save changes' : 'Add entry'} onPress={() => void save()} disabled={uploading} loading={saving} />
        </>
      }
    >
      <Text style={styles.lead}>
        {entry ? 'Marked Self uploaded, because you wrote it yourself.' : 'Saved as Self uploaded and hidden from everyone else. You choose later what to show.'}
      </Text>
      <View style={styles.chips}>
        <ChoiceChips options={SECTION_OPTIONS} value={draft.section} onChange={(section) => set({ section })} />
      </View>
      <InputField label={names.title} value={draft.title} onChangeText={(title) => set({ title })} maxLength={TITLE_MAX} error={errors.title} />
      <InputField label={`${names.organization} (optional)`} value={draft.organization} onChangeText={(organization) => set({ organization })} maxLength={LINE_MAX} />
      <InputField label={`${names.subtitle} (optional)`} value={draft.subtitle} onChangeText={(subtitle) => set({ subtitle })} maxLength={LINE_MAX} />
      <ToggleRow title="Still going on" subtitle="Turn on if it hasn’t ended" value={draft.ongoing} onValueChange={(ongoing) => set(ongoing ? { ongoing, endDate: '' } : { ongoing })} />
      <DayField label="Start date (optional)" value={draft.startDate} onChange={(startDate) => set({ startDate })} future optional error={errors.startDate} />
      {draft.ongoing ? null : <DayField label="End date (optional)" value={draft.endDate} onChange={(endDate) => set({ endDate })} future optional error={errors.endDate} />}
      <InputField
        label="Description (optional)"
        value={draft.description}
        onChangeText={(description) => set({ description })}
        maxLength={DESCRIPTION_MAX}
        multiline
        showCount
      />
      <InputField
        label="Link (optional)"
        value={draft.url}
        onChangeText={(url) => set({ url })}
        placeholder="https://"
        maxLength={URL_MAX}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        error={errors.url}
      />
      <InputField label="Tags (optional)" value={draft.tags} onChangeText={(tags) => set({ tags })} placeholder="TypeScript, Design" hint="Separate them with commas" error={errors.tags} />
      <AttachmentField
        note="Only you can open it, even if you show the entry, unless you share it with a temporary link."
        file={file}
        send={(picked, options) => PassportService.upload(token, picked, options)}
        onChange={setFile}
        busy={uploading}
        onBusy={setUploading}
      />
    </ScreenContainer>
  );
}

/** Add an entry, starting in the section it was opened from. */
export function NewEntryScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  return <EntryForm start={emptyDraft(isSection(section) ? section : 'education')} />;
}

export function EditEntryScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => PassportService.entry(token, id), id);
  if (data) return <EntryForm entry={data} start={draftOf(data)} />;
  return (
    <ScreenContainer title="Edit entry">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  // The chips scroll to the screen's edges, past the body's own padding.
  chips: { marginHorizontal: -Spacing.three, paddingVertical: Spacing.two },
});
