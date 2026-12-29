import { StyleSheet, Text } from 'react-native';
import { Brand, Typography } from '@/constants/theme';
import { PriceLine } from '@/features/coaching/components/Parts';
import type { Deposit, Extra } from '@/types/stays';

/** What the owner collects at move-in, apart from what's paid on Ruxstar today: the deposit and any other charges. */
export function OwnerDues({ deposit, extras = [] }: { deposit: Deposit; extras?: Extra[] }) {
  if (!deposit.amount && !extras.length) return <Text style={styles.small}>No deposit</Text>;
  return (
    <>
      <Text style={styles.strong}>Paid to the owner at move-in, not on Ruxstar</Text>
      {deposit.amount ? <PriceLine label="Deposit" amount={deposit.amount} /> : null}
      {extras.map((x) => (
        <PriceLine key={x.name} label={x.name} amount={x.amount} />
      ))}
      {deposit.amount && deposit.note ? <Text style={styles.small}>{`Deposit note: ${deposit.note}`}</Text> : null}
    </>
  );
}

const styles = StyleSheet.create({
  strong: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
});
