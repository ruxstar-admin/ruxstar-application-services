import * as Location from 'expo-location';
import type { Point } from '@/types/turf';

const LOCATE_TIMEOUT_MS = 10_000;

/** Where the phone is, or what stopped it: location turned off for the app, or no fix in time. */
export async function locateMe(): Promise<{ point: Point } | { problem: string }> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return { problem: 'Location is off for Ruxstar. Allow it in Settings to see what’s near you.' };
    const fix = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), LOCATE_TIMEOUT_MS)),
    ]);
    return { point: { lat: fix.coords.latitude, lng: fix.coords.longitude } };
  } catch {
    return { problem: 'Couldn’t find where you are. Try again outdoors, or search by city.' };
  }
}
