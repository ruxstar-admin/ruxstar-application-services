import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { contactSupport } from '@/features/support/lib/support';

/** Help for an order that hasn't arrived yet. Ruxstar answers late ones first. Same as the website. */
export function DeliveryHelp({ type, id, orderNo }: { type: 'order' | 'payment'; id: string; orderNo: number }) {
  const router = useRouter();
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Is your order late, or is something wrong with the delivery?</Text>
      <Text style={styles.text}>Tell us here. We answer late orders first.</Text>
      <PrimaryButton
        label="Get help with this delivery"
        variant="outline"
        onPress={() => router.push(contactSupport('delivery', { type, id, label: `Order #${orderNo}` }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, padding: Spacing.three },
  title: { ...Typography.bodyStrong, color: Brand.text },
  text: { ...Typography.caption, color: Brand.textMuted },
});
