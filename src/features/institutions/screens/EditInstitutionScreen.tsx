import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { ShopCover } from '@/features/pod/components/ShopCover';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import type { Institution, InstitutionPatch } from '@/types/institution';
import type { PostPhoto } from '@/types/social';
import { InstitutionLogo } from '../components/InstitutionRow';
import { DuplicateNotice } from '../components/DuplicateNotice';
import { PageFields } from '../components/PageFields';
import { usePhotoUpload, type UploadedPhoto } from '../components/PhotoPicker';
import { checkPage, duplicateOf, pageDraftOf, patchBody, type PageDraft } from '../lib/institution';

/** A new photo, null to take it off, undefined to keep it. */
type PhotoChange = UploadedPhoto | null | undefined;

const shownPhoto = (change: PhotoChange, current: PostPhoto | null): PostPhoto | null =>
  change === undefined ? current : change ? { url: change.url, width: 0, height: 0 } : null;

function Form({ institution }: { institution: Institution }) {
  const router = useRouter();
  const token = useAuthToken();
  const [draft, setDraft] = useState<PageDraft>(() => pageDraftOf(institution));
  const [logo, setLogo] = useState<PhotoChange>(undefined);
  const [cover, setCover] = useState<PhotoChange>(undefined);
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<ReturnType<typeof duplicateOf>>(null);
  const logoUpload = usePhotoUpload();
  const coverUpload = usePhotoUpload();

  const errors = checkPage(draft);
  const patch: InstitutionPatch = {
    ...patchBody(institution, draft),
    ...(logo !== undefined ? { logoId: logo?.id ?? null } : {}),
    ...(cover !== undefined ? { coverId: cover?.id ?? null } : {}),
  };
  const changed = Object.keys(patch).length > 0;
  const logoShown = shownPhoto(logo, institution.logo);
  const coverShown = shownPhoto(cover, institution.cover);

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) {
      setFailure('Check the fields marked in red.');
      return;
    }
    setSaving(true);
    setFailure(null);
    setDuplicate(null);
    try {
      await withActionKey('institution-edit', { id: institution.id, patch }, (idempotencyKey) => InstitutionService.update(token, institution.id, patch, { idempotencyKey }));
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      const found = duplicateOf(err);
      setDuplicate(found);
      setFailure(found ? null : errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer title="Edit page" footer={<PrimaryButton label="Save" onPress={save} loading={saving} disabled={!changed} />}>
      {institution.status === 'rejected' ? <Notice tone="warning" text="Saving sends it back to Ruxstar to check again." /> : null}

      <Section title="Logo" />
      <View style={styles.row}>
        <InstitutionLogo name={draft.name || institution.name} logo={logoShown} size={64} />
        <View style={styles.links}>
          <TextLink
            label={logoUpload.busy ? 'Uploading…' : logoShown ? 'Change logo' : 'Add a logo'}
            onPress={async () => {
              const photo = await logoUpload.pick({ aspect: [1, 1] });
              if (photo) setLogo(photo);
            }}
          />
          {logoShown ? <TextLink muted label="Remove" onPress={() => setLogo(null)} /> : null}
        </View>
      </View>
      {logoUpload.failure ? <ErrorBanner message={logoUpload.failure} /> : null}

      <Section title="Cover" />
      {coverShown ? <ShopCover photo={{ ...coverShown, smaller: coverShown.smaller ?? [] }} name={institution.name} width={720} style={styles.cover} /> : null}
      <View style={styles.links}>
        <TextLink
          label={coverUpload.busy ? 'Uploading…' : coverShown ? 'Change cover' : 'Add a cover photo'}
          onPress={async () => {
            const photo = await coverUpload.pick({ aspect: [16, 9] });
            if (photo) setCover(photo);
          }}
        />
        {coverShown ? <TextLink muted label="Remove cover" onPress={() => setCover(null)} /> : null}
      </View>
      {coverUpload.failure ? <ErrorBanner message={coverUpload.failure} /> : null}

      <Section title="Details" />
      <PageFields draft={draft} errors={shown ? errors : {}} onChange={(field, value) => setDraft((d) => ({ ...d, [field]: value }))} />
      <Text style={styles.small}>Your proof and Ruxstar’s check stay as they are.</Text>
      {duplicate ? <DuplicateNotice found={duplicate} /> : null}
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** Its verified representatives, or the person who asked for it while it waits, change the institution's page. */
export function EditInstitutionScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => InstitutionService.get(token, id), id);
  return data ? (
    <Form institution={data} />
  ) : (
    <ScreenContainer title="Edit page">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={5}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  links: { flex: 1, gap: Spacing.one },
  cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: 16, overflow: 'hidden' },
  small: { ...Typography.caption, color: Brand.textMuted },
});
