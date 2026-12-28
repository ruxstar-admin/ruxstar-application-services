import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { fileSize } from '@/features/coaching/lib/materials';
import { errorText } from '@/features/events/lib/messages';
import { withActionKey, type WriteOptions } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import type { PickedFile } from '@/lib/private-file';
import type { PassportAttachment } from '@/types/passport';
import { FILE_MAX_MB, FILE_TYPES, fileProblem, fileTypeOf } from '../lib/passport';

/** One private file, uploaded with `send` as soon as it is picked. The form can't be saved while `busy`. */
export function AttachmentField<T extends PassportAttachment>({
  label = 'File (optional)',
  note,
  pdfOnly = false,
  file,
  send,
  onChange,
  busy,
  onBusy,
}: {
  label?: string;
  /** Who can open it. */
  note: string;
  pdfOnly?: boolean;
  /** The one already saved, or one just uploaded. */
  file: Pick<PassportAttachment, 'name' | 'bytes' | 'contentType'> | null;
  send: (file: PickedFile, options: WriteOptions) => Promise<T>;
  onChange: (file: T | null) => void;
  busy: boolean;
  onBusy: (busy: boolean) => void;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  /** A picked file that didn't upload, for Retry. */
  const [failed, setFailed] = useState<PickedFile | null>(null);

  const upload = async (picked: PickedFile) => {
    onBusy(true);
    setProblem(null);
    setFailed(null);
    try {
      onChange(await withActionKey('passport.upload', picked.uri, (idempotencyKey) => send(picked, { idempotencyKey })));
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
    const result = await DocumentPicker.getDocumentAsync({ type: pdfOnly ? 'application/pdf' : FILE_TYPES, copyToCacheDirectory: true, multiple: false });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    const type = fileTypeOf(asset);
    const wrong = pdfOnly && type !== 'application/pdf' ? 'Use a PDF.' : fileProblem(asset);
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
      <Text style={styles.label}>{label}</Text>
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
      <Text style={styles.small}>{`${pdfOnly ? 'PDF' : 'PDF, JPEG or PNG'}, up to ${FILE_MAX_MB} MB. ${note}`}</Text>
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
