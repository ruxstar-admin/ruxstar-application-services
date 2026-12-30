import { StyleSheet, Text, View } from 'react-native';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { money } from '@/features/vendor/lib/pod';
import { percentOff, priceSpoken } from '../lib/store';

/** The sale price, the MRP struck through and the % off, read out as one line. `big` on the product page. */
export function PriceTag({ price, mrp, from, big, unit }: { price: number; mrp: number | null; from?: boolean; big?: boolean; unit?: string }) {
  const off = percentOff(price, mrp);
  return (
    <View style={styles.row} accessible accessibilityLabel={`${priceSpoken(price, mrp, from)}${unit ? ` for one ${unit}` : ''}`}>
      <Text style={big ? styles.bigPrice : styles.price}>{`${from ? 'From ' : ''}${money(price)}`}</Text>
      {unit ? <Text style={styles.mrpPlain}>{`/ ${unit}`}</Text> : null}
      {off && mrp ? (
        <>
          <Text style={big ? styles.bigMrp : styles.mrp}>{money(mrp)}</Text>
          <Text style={big ? styles.bigOff : styles.off}>{`${off}% off`}</Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: Spacing.two },
  price: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  mrp: { ...Typography.caption, fontSize: 12, color: Brand.textFaint, textDecorationLine: 'line-through' },
  mrpPlain: { ...Typography.caption, fontSize: 13, color: Brand.textMuted },
  off: { ...Typography.caption, fontSize: 12, color: Brand.success },
  bigPrice: { ...Typography.title, color: Brand.text },
  bigMrp: { ...Typography.body, color: Brand.textFaint, textDecorationLine: 'line-through' },
  bigOff: { ...Typography.bodyStrong, color: Brand.success },
});
