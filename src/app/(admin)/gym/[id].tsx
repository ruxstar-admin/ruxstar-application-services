import { Needs } from '@/features/admin/components/parts';
import { ConsoleGymScreen } from '@/features/gym/screens/ConsoleGymScreen';

export default function GymRoute() {
  return (
    <Needs need="businesses.view">
      <ConsoleGymScreen />
    </Needs>
  );
}
