import { Linking, StyleSheet, Text, View } from 'react-native';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card, Section } from '@/features/coaching/components/Parts';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { StaysService } from '@/services/stays-service';
import { dayShort, mapsUrl } from '../lib/stays';

/** Beds friends booked and shared: where to go, which bed and when. */
export function SharedBeds() {
  const token = useAuthToken();
  const { data } = useAsyncResource(() => StaysService.shared(token), 'shared-beds');
  if (!data?.length) return null;
  return (
    <View style={styles.list}>
      <Section title="Shared with you" />
      {data.map((b) => (
        <Card key={b.id}>
          <Text style={styles.strong}>{b.property.name}</Text>
          <Text style={styles.muted}>{b.bed ? `${b.room} · bed ${b.bed}` : b.room}</Text>
          <Text style={styles.muted}>{b.until ? `${dayShort(b.moveIn)} – ${dayShort(b.until)}` : `From ${dayShort(b.moveIn)}`}</Text>
          <Text style={styles.muted}>{`${b.property.address}, ${b.property.city} · Booked by ${b.sharedBy}`}</Text>
          <TextLink label="Get directions" onPress={() => Linking.openURL(mapsUrl(b.property))} />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
});
