import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import type { PostPhoto } from '@/types/social';
import { type ProofDraft } from '../lib/institution';
import { PhotoTiles, usePhotoUpload, type UploadedPhoto } from './PhotoPicker';

/** The API takes up to this many proof photos. */
export const PROOF_PHOTOS_MAX = 4;

/** Someone's role at the institution, official email, proof and photos of it. Only the Ruxstar team sees these. */
export function ProofFields({
  draft,
  errors,
  photos,
  whose = 'your',
  kept,
  onChange,
  onPhotos,
  onReplace,
}: {
  draft: ProofDraft;
  errors: Partial<Record<keyof ProofDraft, string>>;
  photos: UploadedPhoto[];
  /** "your" or "their", for the labels. */
  whose?: 'your' | 'their';
  /** Photos Ruxstar already has, shown instead of the picker until `onReplace`. */
  kept?: PostPhoto[] | null;
  onChange: (field: keyof ProofDraft, value: string) => void;
  onPhotos: (next: UploadedPhoto[]) => void;
  onReplace?: () => void;
}) {
  const upload = usePhotoUpload();
  const add = async () => {
    const photo = await upload.pick();
    if (photo) onPhotos([...photos, photo]);
  };
  return (
    <>
      <InputField
        label={whose === 'your' ? 'Your role there' : 'Their role there'}
        value={draft.designation}
        onChangeText={(v) => onChange('designation', v)}
        maxLength={80}
        placeholder="Like Principal or Placement officer"
        error={errors.designation}
      />
      <InputField
        label={whose === 'your' ? 'Your official email (optional)' : 'Their official email (optional)'}
        value={draft.officialEmail}
        onChangeText={(v) => onChange('officialEmail', v)}
        maxLength={120}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        placeholder="name@college.edu.in"
        error={errors.officialEmail}
      />
      <InputField
        label="Proof"
        value={draft.proof}
        onChangeText={(v) => onChange('proof', v)}
        maxLength={1000}
        multiline
        showCount
        placeholder="An ID card number, a letter, or who at the institution can confirm"
        error={errors.proof}
      />
      <Text style={styles.label}>{`Photos of an ID card or letter (up to ${PROOF_PHOTOS_MAX})`}</Text>
      {kept ? (
        <>
          {kept.length ? (
            <View style={styles.kept}>
              {kept.map((p, i) => (
                <Image key={p.url} source={{ uri: p.smaller?.[0]?.url ?? p.url }} style={styles.thumb} contentFit="cover" accessibilityLabel={`Photo ${i + 1} you sent`} />
              ))}
            </View>
          ) : (
            <Text style={styles.small}>You sent no photos.</Text>
          )}
          <TextLink label={kept.length ? 'Replace these photos' : 'Add photos'} onPress={onReplace ?? (() => undefined)} />
        </>
      ) : (
        <PhotoTiles photos={photos} max={PROOF_PHOTOS_MAX} busy={upload.busy} onAdd={add} onRemove={(p) => onPhotos(photos.filter((x) => x.id !== p.id))} />
      )}
      {upload.failure ? <ErrorBanner message={upload.failure} /> : null}
      <Text style={styles.small}>Only the Ruxstar team sees the proof and its photos.</Text>
    </>
  );
}

const styles = StyleSheet.create({
  label: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
  kept: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  thumb: { width: '31%', aspectRatio: 1, borderRadius: Radius.md, backgroundColor: Brand.surface },
});
