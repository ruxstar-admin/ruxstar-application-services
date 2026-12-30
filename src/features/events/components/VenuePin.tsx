import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { ProfileService } from '@/services/profile-service';

type Point = { lat: number; lng: number };
const LOCATE_TIMEOUT_MS = 10_000;
const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Pinning the venue from where the organiser stands, so "Open in maps" goes to the exact spot. Optional. Same as the website. */
export function VenuePin({ point, onPin }: { point: Point | null; onPin: (point: Point | null, city?: string) => void }) {
  const token = useAuthToken();
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const locate = async () => {
    setLocating(true);
    setNote(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setNote('Location is off for Ruxstar. Allow it in Settings, or leave the pin out.');
      const fix = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), LOCATE_TIMEOUT_MS)),
      ]);
      const at = { lat: round(fix.coords.latitude), lng: round(fix.coords.longitude) };
      const found = await ProfileService.cityAt(token, at.lat, at.lng).catch(() => null);
      onPin(at, found?.city ?? undefined);
      Feedback.success();
    } catch {
      setNote('Couldn’t get your location. Try again, or leave the pin out.');
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={styles.box}>
      <PrimaryButton label={point ? 'Pin my location again' : 'Pin my current location'} variant="outline" loading={locating} onPress={() => void locate()} />
      <Text style={styles.note} accessibilityLiveRegion="polite">
        {note ?? (point ? 'Pinned. People get directions to this exact spot.' : 'At the venue now? Pin it, so people get directions to the exact spot.')}
      </Text>
      {point ? <TextLink muted label="Remove the pin" onPress={() => onPin(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  note: { ...Typography.caption, color: Brand.textMuted },
});
