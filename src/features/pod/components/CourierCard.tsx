import { Linking, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import type { OrderCourier } from '@/types/order';
import { dueText, failedText } from '../lib/sending';

/** The courier company bringing the order, with its tracking number and link. Same as the website. */
export function CourierCard({ courier, delivered }: { courier: OrderCourier; delivered: boolean }) {
  const url = courier.trackingUrl;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Ionicons name="bicycle" size={20} color={delivered ? Brand.textMuted : Brand.primarySoft} />
        <Text style={styles.status}>{delivered ? 'Delivered by courier' : 'On the way by courier'}</Text>
        <Text style={styles.faint}>{courier.name}</Text>
      </View>
      {!delivered && courier.failed ? <Text style={styles.muted}>{failedText(courier.failed)}</Text> : null}
      {!delivered && courier.due ? <Text style={styles.muted}>{dueText(courier.due)}</Text> : null}
      <Text style={styles.muted} selectable>{`Tracking number: ${courier.reference}`}</Text>
      {url && !delivered ? <TextLink label="Track the parcel" onPress={() => void Linking.openURL(url)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  status: { ...Typography.bodyStrong, color: Brand.text, flex: 1 },
  muted: { ...Typography.caption, fontSize: 13, color: Brand.textMuted },
  faint: { ...Typography.caption, fontSize: 12, color: Brand.textFaint },
});
