import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from 'expo-router';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import { Badge } from '@/components/ui/Badge';
import { Brand, Fonts, Radius, Spacing } from '@/constants/theme';
import { BUSINESS_MODULES } from '@/features/vendor/lib/business-modules';
import { Feedback } from '@/lib/haptics';
import type { BusinessModule } from '@/types/business';
import { litIndex, nextStep, stepMs } from '../lib/category-highlight';

const FADE = { duration: 450, easing: Easing.inOut(Easing.quad) };
/** Narrower phones get three in a row, so the names stay readable. */
const NARROW = 340;

function Tile({ module, lit, beta, width, onHold, onPick }: { module: BusinessModule; lit: boolean; beta: boolean; width: `${number}%`; onHold: (on: boolean) => void; onPick: () => void }) {
  const info = BUSINESS_MODULES[module];
  const name = module === 'shop' ? 'Shopping' : info.label;
  const light = useAnimatedStyle(() => ({ opacity: withTiming(lit ? 1 : 0, FADE) }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={beta ? `${name}, beta` : name}
      onPressIn={() => onHold(true)}
      onPressOut={() => onHold(false)}
      onHoverIn={() => onHold(true)}
      onHoverOut={() => onHold(false)}
      onFocus={() => onHold(true)}
      onBlur={() => onHold(false)}
      onPress={() => {
        Feedback.tap();
        onPick();
      }}
      style={[styles.tile, { width }]}
    >
      <Animated.View style={[styles.light, light]} />
      <View style={styles.icon}>
        <Ionicons name={info.icon} size={28} color={Brand.primarySoft} />
      </View>
      <Text style={styles.label}>{name}</Text>
      {beta ? <Badge label="Beta" tone="accent" /> : null}
    </Pressable>
  );
}

/**
 * Every open kind of business in a grid that stays put. One icon at a time is softly lit; touching or focusing one lights
 * that one and pauses the rest. Only a press opens a category. Same as the website.
 */
export function CategoryGrid({
  modules,
  beta,
  onPick,
}: {
  modules: readonly BusinessModule[];
  /** Open to this person only as a tester or Ruxstar staff. */
  beta: ReadonlySet<BusinessModule>;
  onPick: (module: BusinessModule) => void;
}) {
  const still = useReducedMotion();
  const onScreen = useIsFocused();
  const { width } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [held, setHeld] = useState<number | null>(null);
  const count = modules.length;
  const paused = still || !onScreen || held !== null || count === 0;

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setStep((s) => nextStep(s, count)), stepMs(step));
    return () => clearTimeout(t);
  }, [paused, step, count]);

  if (count === 0) return null;
  const lit = litIndex(step, count, held, still);
  return (
    <View style={styles.grid} accessibilityLabel="Types of business">
      {modules.map((m, i) => (
        <Tile
          key={m}
          module={m}
          lit={lit === i}
          beta={beta.has(m)}
          width={width < NARROW ? '33.33%' : '25%'}
          onHold={(on) => setHeld((h) => (on ? i : h === i ? null : h))}
          onPick={() => onPick(m)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.two },
  tile: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.two, paddingHorizontal: Spacing.one },
  light: { ...StyleSheet.absoluteFill, borderRadius: Radius.md, borderWidth: 1, borderColor: Brand.primary, backgroundColor: Brand.surfaceAlt },
  icon: {
    width: 60,
    height: 60,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  label: { fontFamily: Fonts.medium, fontSize: 12, lineHeight: 16, color: Brand.text, textAlign: 'center' },
});
