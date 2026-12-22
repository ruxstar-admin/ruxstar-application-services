import { useLocalSearchParams } from 'expo-router';
import { VenueFormScreen } from '@/features/halls/screens/VenueFormScreen';

export default function EditVenueRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <VenueFormScreen venueId={id} />;
}
