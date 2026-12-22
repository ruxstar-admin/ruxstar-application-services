import { useLocalSearchParams } from 'expo-router';
import { PlansFormScreen } from '@/features/gym/screens/PlansFormScreen';

export default function GymPlansRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlansFormScreen gymId={id} />;
}
