import { useLocalSearchParams } from 'expo-router';
import { GymFormScreen } from '@/features/gym/screens/GymFormScreen';

/** The business id comes in as `id`; the form reads it as `businessId`. */
export default function NewGymRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GymFormScreen businessId={id} />;
}
