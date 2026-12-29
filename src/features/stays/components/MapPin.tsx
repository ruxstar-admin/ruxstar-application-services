import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Feedback } from '@/lib/haptics';
import type { Point } from '@/types/turf';

const LOCATE_TIMEOUT_MS = 10_000;
const PROBLEM = 'Couldn’t get your location. Allow location for Ruxstar, or leave the pin out.';
const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** The owner pins the property where they stand; directions and the distance from a college use it. */
export function MapPin({ point, onChange }: { point: Point | null; onChange: (point: Point | null) => void }) {
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const locate = async () => {
    setLocating(true);
    setProblem(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setProblem(PROBLEM);
      const fix = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), LOCATE_TIMEOUT_MS)),
      ]);
      onChange({ lat: round(fix.coords.latitude), lng: round(fix.coords.longitude) });
      Feedback.success();
    } catch {
      setProblem(PROBLEM);
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={styles.box}>
      <Text style={styles.label}>Map pin (optional)</Text>
      <Text style={styles.hint}>
        {point ? `Pinned at ${point.lat}, ${point.lng}. Tenants get directions to it.` : 'Stand at the gate and pin it, so directions go to the right place.'}
      </Text>
      <PrimaryButton label={point ? 'Pin again here' : 'Pin where I am'} variant="outline" loading={locating} onPress={() => void locate()} />
      {point ? <TextLink muted label="Remove pin" onPress={() => onChange(null)} /> : null}
      {problem ? <Text style={styles.problem}>{problem}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  hint: { ...Typography.caption, color: Brand.textMuted },
  problem: { ...Typography.caption, color: Brand.warning },
});
