import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { fileSize } from '@/features/coaching/lib/materials';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { PassportService, type PickedPassportFile } from '@/services/passport-service';
import type { PassportAttachment, PassportFile } from '@/types/passport';
import { FILE_MAX_MB, FILE_TYPES, fileProblem, fileTypeOf } from '../lib/passport';

/** The file on the form: the one already saved with the entry, or one just uploaded, which has an id. */
export type FormFile = PassportAttachment | PassportFile;

/** One private file, uploaded as soon as it is picked. The form can't be saved while `busy`. */
export function AttachmentField({
  file,
  onChange,
  busy,
  onBusy,
}: {
  file: FormFile | null;
  onChange: (file: FormFile | null) => void;
  busy: boolean;
  onBusy: (busy: boolean) => void;
}) {
  const token = useAuthToken();
  const [problem, setProblem] = useState<string | null>(null);
  /** A picked file that didn't upload, for Retry. */
  const [failed, setFailed] = useState<PickedPassportFile | null>(null);

  const upload = async (picked: PickedPassportFile) => {
    onBusy(true);
    setProblem(null);
    setFailed(null);
    try {
      onChange(await withActionKey('passport.upload', picked.uri, (idempotencyKey) => PassportService.upload(token, picked, { idempotencyKey })));
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setProblem(errorText(err));
      setFailed(picked);
    } finally {
      onBusy(false);
    }
  };

  const pick = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: FILE_TYPES, copyToCacheDirectory: true, multiple: false });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    const type = fileTypeOf(asset);
    const wrong = fileProblem(asset);
    if (wrong || !type) {
      Feedback.error();
      setFailed(null);
      setProblem(wrong);
      return;
    }
    await upload({ uri: asset.uri, name: asset.name, type, blob: asset.file });
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>File (optional)</Text>
      {file ? (
        <View style={styles.file}>
          <Ionicons name={file.contentType === 'application/pdf' ? 'document-text-outline' : 'image-outline'} size={20} color={Brand.primarySoft} />
          <View style={styles.text}>
            <Text style={styles.name} numberOfLines={1}>
              {file.name}
            </Text>
            <Text style={styles.small}>{fileSize(file.bytes)}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${file.name}`} disabled={busy} hitSlop={12} onPress={() => onChange(null)}>
            <Ionicons name="close" size={20} color={Brand.textMuted} />
          </Pressable>
        </View>
      ) : null}
      {problem ? <ErrorBanner message={problem} onRetry={failed ? () => void upload(failed) : undefined} /> : null}
      {busy ? (
        <View style={styles.sending}>
          <ActivityIndicator color={Brand.primarySoft} size="small" />
          <Text style={styles.small}>Uploading…</Text>
        </View>
      ) : (
        <TextLink label={file ? 'Replace file' : 'Add a file'} onPress={() => void pick()} />
      )}
      <Text style={styles.small}>{`PDF, JPEG or PNG, up to ${FILE_MAX_MB} MB. Only you can open it, even if you show the entry.`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  label: { ...Typography.caption, color: Brand.textMuted },
  file: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.md, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  text: { flex: 1, gap: 2 },
  name: { ...Typography.body, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  sending: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
