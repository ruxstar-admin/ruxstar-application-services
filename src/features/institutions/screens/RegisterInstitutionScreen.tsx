import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import { InstitutionLogo } from '../components/InstitutionRow';
import { DuplicateNotice } from '../components/DuplicateNotice';
import { PageFields } from '../components/PageFields';
import { usePhotoUpload, type UploadedPhoto } from '../components/PhotoPicker';
import { ProofFields } from '../components/ProofFields';
import { checkPage, checkProof, createBody, duplicateOf, type PageDraft, type ProofDraft } from '../lib/institution';

const EMPTY_PAGE: PageDraft = { name: '', type: 'college', city: '', address: '', about: '', website: '', registrationNo: '' };
const EMPTY_PROOF: ProofDraft = { designation: '', officialEmail: '', proof: '' };

/** Asks Ruxstar for an institution's page. You become its first representative once Ruxstar checks your proof. */
export function RegisterInstitutionScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const [page, setPage] = useState(EMPTY_PAGE);
  const [proof, setProof] = useState(EMPTY_PROOF);
  const [logo, setLogo] = useState<UploadedPhoto | null>(null);
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<ReturnType<typeof duplicateOf>>(null);
  const logoUpload = usePhotoUpload();

  const pageErrors = checkPage(page);
  const proofErrors = checkProof(proof);
  const valid = !Object.keys(pageErrors).length && !Object.keys(proofErrors).length;

  const pickLogo = async () => {
    const photo = await logoUpload.pick({ aspect: [1, 1] });
    if (photo) setLogo(photo);
  };

  const submit = async () => {
    setShown(true);
    if (!valid) {
      setFailure('Check the fields marked in red.');
      return;
    }
    setSaving(true);
    setFailure(null);
    setDuplicate(null);
    const body = createBody(page, proof, { logoId: logo?.id, proofPhotoIds: photos.map((p) => p.id) });
    try {
      const made = await withActionKey('institution-create', body, (idempotencyKey) => InstitutionService.create(token, body, { idempotencyKey }));
      Feedback.success();
      router.replace({ pathname: '/(customer)/institution/[id]', params: { id: made.id } });
    } catch (err) {
      Feedback.error();
      // Photos already used or expired: they have to be added again.
      if (err instanceof ApiError && err.detailFor('proofPhotoIds')) setPhotos([]);
      if (err instanceof ApiError && err.detailFor('logoId')) setLogo(null);
      const found = duplicateOf(err);
      setDuplicate(found);
      setFailure(found ? null : errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer title="Add your institution" footer={<PrimaryButton label="Send to Ruxstar" onPress={submit} loading={saving} />}>
      <Text style={styles.lead}>
        Ruxstar checks the institution and that you speak for it. Once it’s verified, students can find it and ask to join, and you can start its clubs.
      </Text>

      <Section title="The institution" />
      <View style={styles.logoRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={logo ? 'Change the logo' : 'Add a logo'} disabled={logoUpload.busy} onPress={pickLogo} style={styles.logo}>
          {logo ? (
            <InstitutionLogo name={page.name || 'Logo'} logo={{ url: logo.url, width: 0, height: 0 }} size={64} />
          ) : (
            <InstitutionLogo name={page.name || '+'} logo={null} size={64} />
          )}
        </Pressable>
        <View style={styles.logoText}>
          <TextLink label={logoUpload.busy ? 'Uploading…' : logo ? 'Change logo' : 'Add a logo (optional)'} onPress={pickLogo} />
          {logo ? <TextLink muted label="Remove" onPress={() => setLogo(null)} /> : null}
        </View>
      </View>
      {logoUpload.failure ? <ErrorBanner message={logoUpload.failure} /> : null}
      <PageFields draft={page} errors={shown ? pageErrors : {}} onChange={(field, value) => setPage((d) => ({ ...d, [field]: value }))} />

      <Section title="You" />
      <ProofFields
        draft={proof}
        errors={shown ? proofErrors : {}}
        photos={photos}
        onChange={(field, value) => setProof((d) => ({ ...d, [field]: value }))}
        onPhotos={setPhotos}
      />

      {duplicate ? <DuplicateNotice found={duplicate} /> : null}
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  logo: { borderRadius: Radius.md },
  logoText: { flex: 1, gap: Spacing.one },
});
