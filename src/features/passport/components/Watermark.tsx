import { StyleSheet, Text, View } from 'react-native';
import { Brand, Typography } from '@/constants/theme';

const LINES = 9;

/** Whose passport it is, who opened it and when, repeated faintly over the whole screen. Touches pass through. */
export function Watermark({ text }: { text: string }) {
  return (
    <View style={styles.cover} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
      {Array.from({ length: LINES }, (_, i) => (
        <Text key={i} style={styles.line}>
          {text}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, overflow: 'hidden', justifyContent: 'space-around', pointerEvents: 'none' },
  line: { ...Typography.caption, color: Brand.text, opacity: 0.13, textAlign: 'center', transform: [{ rotate: '-24deg' }] },
});
