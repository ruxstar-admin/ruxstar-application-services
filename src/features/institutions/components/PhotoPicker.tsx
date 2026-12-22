import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { toUploadJpeg } from '@/features/profile/lib/profile-photo';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { SocialService } from '@/services/social-service';

/** The API keeps photos within 1440 px. */
const UPLOAD_SIDE = 1440;

/** A photo uploaded with `POST /social/media`, waiting to be sent by id with a form. */
export interface UploadedPhoto {
  id: string;
  url: string;
}

/**
 * Picks a photo and uploads it at once, so the form only sends its id. `aspect` crops it, like [1, 1] for a logo. Uploads
 * not sent with a form within a day are deleted by the API.
 */
export function usePhotoUpload() {
  const token = useAuthToken();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const pick = async ({ aspect }: { aspect?: [number, number] } = {}): Promise<UploadedPhoto | null> => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: !!aspect, aspect, quality: 1 });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return null;
    setBusy(true);
    setFailure(null);
    try {
      const photo = await SocialService.uploadPhoto(token, await toUploadJpeg(asset, UPLOAD_SIDE, aspect ? aspect[0] / aspect[1] : undefined));
      Feedback.success();
      return { id: photo.id, url: photo.smaller?.[0]?.url ?? photo.url };
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
      return null;
    } finally {
      setBusy(false);
    }
  };

  return { pick, busy, failure };
}

/** Photo thumbnails with remove buttons and an add tile, up to `max`. */
export function PhotoTiles({
  photos,
  max,
  busy,
  label = 'Add photo',
  onAdd,
  onRemove,
}: {
  photos: UploadedPhoto[];
  max: number;
  busy: boolean;
  label?: string;
  onAdd: () => void;
  onRemove: (p: UploadedPhoto) => void;
}) {
  return (
    <View style={styles.photos}>
      {photos.map((p, i) => (
        <View key={p.id} style={styles.thumb}>
          <Image source={{ uri: p.url }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={`Photo ${i + 1}`} />
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} hitSlop={8} onPress={() => onRemove(p)} style={styles.remove}>
            <Ionicons name="close" size={16} color={Brand.text} />
          </Pressable>
        </View>
      ))}
      {photos.length < max ? (
        <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy} onPress={onAdd} style={({ pressed }) => [styles.thumb, styles.add, pressed && styles.pressed]}>
          {busy ? <ActivityIndicator color={Brand.primarySoft} /> : <Ionicons name="camera-outline" size={24} color={Brand.primarySoft} />}
          <Text style={styles.small}>{busy ? 'Uploading' : label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  small: { ...Typography.caption, color: Brand.textMuted, textAlign: 'center' },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  thumb: { width: '31%', aspectRatio: 1, borderRadius: Radius.md, overflow: 'hidden', backgroundColor: Brand.surface },
  remove: { position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(13,12,18,0.78)' },
  add: { alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderStyle: 'dashed', borderColor: Brand.border },
});
