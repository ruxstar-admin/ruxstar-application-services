import { StyleSheet, Text, View } from 'react-native';
import { Brand, Typography } from '@/constants/theme';
import type { Diet } from '@/types/store';
import { DIET_LABEL } from '../lib/about';

const COLOR: Record<Diet, string> = { veg: Brand.success, egg: Brand.warning, non_veg: Brand.error };

/** The square and dot shown on food packs in India, with its word beside it when there's room. */
export function DietMark({ diet, word }: { diet: Diet; word?: boolean }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={DIET_LABEL[diet]}>
      <View style={[styles.box, { borderColor: COLOR[diet] }]}>
        <View style={[styles.dot, { backgroundColor: COLOR[diet] }]} />
      </View>
      {word ? <Text style={styles.word}>{DIET_LABEL[diet]}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  box: { width: 14, height: 14, borderWidth: 1.5, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  word: { ...Typography.body, fontSize: 14, color: Brand.text },
});
