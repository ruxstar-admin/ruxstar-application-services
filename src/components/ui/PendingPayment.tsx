import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';

const POLL_MS = 8000;

/** Looks again while the bank decides on a payment, so the screen moves on by itself. */
export function useWhilePending(pending: boolean, reload: () => unknown) {
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => void reload(), POLL_MS);
    return () => clearInterval(timer);
  }, [pending, reload]);
}

/** In place of Pay while the bank decides on the last attempt. */
export function PendingPayment() {
  return (
    <View style={styles.card} accessibilityRole="alert">
      <Ionicons name="time-outline" size={22} color={Brand.primarySoft} />
      <View style={styles.text}>
        <Text style={styles.title}>Waiting for your bank</Text>
        <Text style={styles.body}>Your payment is still being confirmed, so please don’t pay again. This updates by itself. If it doesn’t go through, you can try again here.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  text: { flex: 1, gap: Spacing.one },
  title: { ...Typography.bodyStrong, color: Brand.text },
  body: { ...Typography.caption, color: Brand.textMuted },
});
