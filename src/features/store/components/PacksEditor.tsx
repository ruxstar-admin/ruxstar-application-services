import { StyleSheet, Text, TextInput, View } from 'react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Feedback } from '@/lib/haptics';
import { PACK_UNITS } from '../lib/grocery';
import { newPackRow, packName, type PackRow } from '../lib/grocery-forms';
import { Cell } from './VariantTable';

const sizeText = (text: string) => text.replace(/[^\d.]/g, '').slice(0, 9);

/** A grocery product's pack sizes: each a size and unit with its own price, MRP, stock and SKU. */
export function PacksEditor({ rows, onChange, maxPacks }: { rows: PackRow[]; onChange: (rows: PackRow[]) => void; maxPacks: number }) {
  const set = (i: number, patch: Partial<PackRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <View style={styles.wrap}>
      {rows.map((r, i) => (
        <View key={r.key} style={styles.row}>
          <View style={styles.head}>
            <Text style={styles.strong}>{packName(r)}</Text>
            {rows.length > 1 ? (
              <TextLink
                label="Remove"
                muted
                onPress={() => {
                  Feedback.tap();
                  onChange(rows.filter((_, j) => j !== i));
                }}
              />
            ) : null}
          </View>
          <View style={styles.size}>
            <Text style={styles.cellLabel}>Size</Text>
            <TextInput
              value={r.quantity}
              onChangeText={(t) => set(i, { quantity: sizeText(t) })}
              keyboardType="decimal-pad"
              placeholder={r.unit === 'pc' ? '6' : '500'}
              placeholderTextColor={Brand.textFaint}
              accessibilityLabel={`Pack ${i + 1} size`}
              style={styles.input}
            />
          </View>
          <View style={styles.bleed}>
            <ChoiceChips options={PACK_UNITS} value={r.unit} onChange={(unit) => set(i, { unit })} />
          </View>
          <View style={styles.cells}>
            <Cell label="Price" value={r.price} onChange={(price) => set(i, { price })} kind="rupees" />
            <Cell label="MRP" value={r.mrp} onChange={(mrp) => set(i, { mrp })} kind="rupees" />
            <Cell label="Stock" value={r.stock} onChange={(stock) => set(i, { stock })} kind="whole" />
            <Cell label="SKU" value={r.sku} onChange={(sku) => set(i, { sku })} kind="text" wide />
          </View>
        </View>
      ))}
      {rows.length < maxPacks ? (
        <TextLink
          label="Add a pack size"
          onPress={() => {
            Feedback.tap();
            onChange([...rows, newPackRow(rows.at(-1))]);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  row: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three, minHeight: 32 },
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text, flex: 1 },
  size: { gap: 2 },
  bleed: { marginHorizontal: -Spacing.three },
  cells: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  cellLabel: { ...Typography.caption, fontSize: 12, color: Brand.textMuted },
  input: { height: 44, paddingHorizontal: Spacing.two, borderRadius: Radius.md, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.bg, color: Brand.text, ...Typography.body },
});
