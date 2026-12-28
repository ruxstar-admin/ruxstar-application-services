import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { Brand, Radius } from '@/constants/theme';
import { fileSize } from '@/features/coaching/lib/materials';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useOpenFile } from '@/hooks/use-open-file';
import { Feedback } from '@/lib/haptics';
import { viewableImage } from '@/lib/share-file';
import { PassportShareService } from '@/services/passport-share-service';
import type { PassportAttachment } from '@/types/passport';

interface SharedFileProps {
  shareToken: string;
  item: { type: 'entries' | 'records'; id: string };
  file: PassportAttachment;
  allowDownload: boolean;
}

/** A private file in someone's share. Pictures show here; saving any file needs the owner to allow downloads. */
export function SharedFile({ shareToken, item, file, allowDownload }: SharedFileProps) {
  const token = useAuthToken();
  const download = useOpenFile();
  const [picture, setPicture] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const release = useRef<(() => void) | null>(null);
  const gone = useRef(false);
  const isPicture = file.contentType !== 'application/pdf';

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      release.current?.();
    };
  }, []);

  const show = async () => {
    if (loading) return;
    setLoading(true);
    setFailure(null);
    try {
      const shown = viewableImage(await PassportShareService.file(token, shareToken, item, false), file.contentType);
      if (gone.current) return shown.release();
      release.current = shown.release;
      setPicture(shown.uri);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  const spinner = <ActivityIndicator color={Brand.primarySoft} />;
  const size = fileSize(file.bytes);
  const problem = failure ?? download.failure;
  return (
    <>
      {picture ? (
        <Image source={{ uri: picture }} style={styles.picture} contentFit="contain" cachePolicy="none" accessibilityLabel={file.name} />
      ) : isPicture ? (
        <ListRow icon="image-outline" title={file.name} subtitle={`${size} · Tap to view`} right={loading ? spinner : undefined} onPress={() => void show()} />
      ) : null}
      {allowDownload ? (
        <ListRow
          icon="download-outline"
          title={isPicture ? 'Download the picture' : file.name}
          subtitle={isPicture ? undefined : `${size} · Tap to download`}
          right={download.opening ? spinner : undefined}
          onPress={() => void download.open(() => PassportShareService.file(token, shareToken, item, true), file)}
        />
      ) : isPicture ? null : (
        <ListRow icon="document-lock-outline" title={file.name} subtitle={`${size} · View only. The app can’t show PDFs, so ask the owner to allow downloads.`} />
      )}
      {problem ? <ErrorBanner message={problem} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  picture: { width: '100%', aspectRatio: 3 / 4, borderRadius: Radius.md, backgroundColor: Brand.surface },
});
