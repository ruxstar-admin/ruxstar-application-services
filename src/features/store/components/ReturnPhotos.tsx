import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { toUploadJpeg } from '@/features/profile/lib/profile-photo';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { addReturnPhoto, getReturnPhotos } from '@/services/store-service';
import type { ReturnPhotosView, StoreModule } from '@/types/store';

const PHOTO_SIDE = 1600;

/** Photos of what arrived, on a return: the customer adds up to 3, and the shop and Ruxstar see them. Same as the website. */
export function ReturnPhotos({ module, orderId, viewer, status }: { module: StoreModule; orderId: string; viewer: 'customer' | 'desk' | 'staff'; status: string }) {
  const token = useAuthToken();
  const [data, setData] = useState<ReturnPhotosView | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());

  useEffect(() => {
    let live = true;
    getReturnPhotos(token, module, orderId, viewer).then(
      (next) => live && setData(next),
      () => live && setError('The photos didn’t load. Refresh to try again.'),
    );
    return () => {
      live = false;
    };
  }, [token, module, orderId, viewer, status]);

  const add = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    setAdding(true);
    setError(null);
    try {
      setData(await addReturnPhoto(token, module, orderId, await toUploadJpeg(asset, PHOTO_SIDE), key.current));
      key.current = newIdempotencyKey();
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      setError(err instanceof Error ? err.message : 'Could not add the photo. Try again.');
    } finally {
      setAdding(false);
    }
  };

  const room = viewer === 'customer' && !!data?.canAdd;
  if (!error && !data?.photos.length && !room) return null;
  return (
    <>
      {room ? <Text style={styles.muted}>Add up to 3 photos of what arrived. They help settle it faster.</Text> : null}
      {data?.photos.length || room ? (
        <View style={styles.photos}>
          {data?.photos.map((photo, i) => (
            <Pressable key={photo.id} accessibilityRole="imagebutton" accessibilityLabel={`Photo ${i + 1}`} onPress={() => WebBrowser.openBrowserAsync(photo.url)}>
              <Image source={{ uri: photo.url }} style={styles.photo} accessibilityIgnoresInvertColors />
            </Pressable>
          ))}
          {room ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Add a photo" onPress={() => void add()} disabled={adding} style={[styles.photo, styles.add, adding && styles.busy]}>
              <Ionicons name="camera-outline" size={22} color={Brand.textMuted} />
              <Text style={styles.faint}>{adding ? 'Adding…' : 'Add photo'}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {error ? <ErrorBanner message={error} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  muted: { ...Typography.caption, color: Brand.textMuted },
  faint: { ...Typography.caption, fontSize: 12, color: Brand.textMuted },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  photo: { width: 80, height: 80, borderRadius: Radius.sm, backgroundColor: Brand.surfaceAlt },
  add: { alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderStyle: 'dashed', borderColor: Brand.border },
  busy: { opacity: 0.6 },
});
