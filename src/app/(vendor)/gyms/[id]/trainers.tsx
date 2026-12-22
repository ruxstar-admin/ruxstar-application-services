import { useLocalSearchParams } from 'expo-router';
import { TrainersFormScreen } from '@/features/gym/screens/TrainersFormScreen';

export default function GymTrainersRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TrainersFormScreen gymId={id} />;
}
