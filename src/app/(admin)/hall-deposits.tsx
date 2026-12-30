import { Needs } from '@/features/admin/components/parts';
import { ConsoleDepositsScreen } from '@/features/halls/screens/ConsoleDepositsScreen';

export default function HallDepositsRoute() {
  return (
    <Needs need="orders.view">
      <ConsoleDepositsScreen />
    </Needs>
  );
}
