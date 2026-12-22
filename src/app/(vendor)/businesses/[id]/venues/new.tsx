import { useLocalSearchParams } from 'expo-router';
import { VenueFormScreen } from '@/features/halls/screens/VenueFormScreen';

/** The business id comes in as `id`; the form reads it as `businessId`. */
export default function NewVenueRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <VenueFormScreen businessId={id} />;
}
