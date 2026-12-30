import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Feedback } from '@/lib/haptics';

/** A count that opens the list it counted. */
export function CountTile({ value, label, onPress }: { value: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label}`}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <Text style={styles.value}>{value}</Text>
      <View style={styles.foot}>
        <Text style={styles.label}>{label}</Text>
        <Ionicons name="chevron-forward" size={14} color={Brand.textMuted} />
      </View>
    </Pressable>
  );
}

export const CountTiles = ({ children }: { children: React.ReactNode }) => <View style={styles.tiles}>{children}</View>;

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tile: { flexGrow: 1, flexBasis: 96, gap: 2, padding: Spacing.three, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg },
  pressed: { opacity: 0.7 },
  value: { ...Typography.title, color: Brand.text },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  label: { ...Typography.caption, color: Brand.textMuted, flexShrink: 1 },
});
