import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ListRow } from '@/components/ui/ListRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import type { InvoiceAudience, InvoiceRef } from '@/types/invoice';
import { useInvoicePath } from '../lib/routes';
import { InvoiceRow } from './InvoiceRow';

/**
 * An order's GST invoices and credit notes, each opening the document. Nothing for older orders, which have none.
 * `paymentOf` (the order's id) adds a link to its payment, for the customer who paid.
 */
export function OrderInvoices({ refs, audience = 'customer', paymentOf }: { refs: InvoiceRef[] | undefined; audience?: InvoiceAudience; paymentOf?: string }) {
  const router = useRouter();
  const path = useInvoicePath(audience);
  if (!refs?.length) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.section}>{refs.length === 1 ? 'Invoice' : 'Invoices'}</Text>
      {refs.map((ref) => (
        <InvoiceRow
          key={ref.id}
          doc={ref}
          detail={ref.issuer === 'ruxstar' ? 'Ruxstar' : undefined}
          onPress={() => router.push({ pathname: path, params: { id: ref.id } })}
        />
      ))}
      {paymentOf ? (
        <ListRow
          icon="wallet-outline"
          title="Payment and refunds"
          subtitle="How you paid, and where any refund is"
          onPress={() => router.push({ pathname: '/(customer)/payments', params: { open: paymentOf } })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  section: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.four, marginBottom: Spacing.one },
});
