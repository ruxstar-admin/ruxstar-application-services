import { Needs } from '@/features/admin/components/parts';
import { ConsoleGymsScreen } from '@/features/gym/screens/ConsoleGymsScreen';

export default function GymsRoute() {
  return (
    <Needs need="businesses.view">
      <ConsoleGymsScreen />
    </Needs>
  );
}
