import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { MAX_PHOTOS } from '../lib/about';

/** Up to 4 photos of a product, the first one the main one. */
export function ProductPhotosField({
  photos,
  busy,
  onAdd,
  onMain,
  onRemove,
}: {
  photos: readonly { id: string; url: string }[];
  busy: boolean;
  onAdd: () => void;
  onMain: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Photos</Text>
      {photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {photos.map((p, i) => (
            <View key={p.id} style={styles.item}>
              <Image source={{ uri: p.url }} style={styles.photo} contentFit="cover" accessibilityLabel={`Product photo ${i + 1}`} />
              {i === 0 ? <Text style={styles.small}>Main photo</Text> : <TextLink label="Make main" onPress={() => !busy && onMain(p.id)} />}
              <TextLink label="Remove" muted onPress={() => !busy && onRemove(p.id)} />
            </View>
          ))}
        </ScrollView>
      ) : null}
      {photos.length < MAX_PHOTOS ? <TextLink label={busy ? 'Saving…' : photos.length ? 'Add another photo' : 'Add a photo'} onPress={() => !busy && onAdd()} /> : null}
      <Text style={styles.small}>{`Up to ${MAX_PHOTOS} square photos. The main one shows in lists, and all of them on the product page.`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  label: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text },
  row: { gap: Spacing.three },
  item: { alignItems: 'center', gap: Spacing.one },
  photo: { width: 120, height: 120, borderRadius: Radius.md, backgroundColor: Brand.surfaceAlt },
  small: { ...Typography.caption, color: Brand.textMuted },
});
