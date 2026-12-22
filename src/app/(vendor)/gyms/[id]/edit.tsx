import { useLocalSearchParams } from 'expo-router';
import { GymFormScreen } from '@/features/gym/screens/GymFormScreen';

export default function EditGymRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GymFormScreen gymId={id} />;
}
