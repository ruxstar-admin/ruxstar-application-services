import { Needs } from '@/features/admin/components/parts';
import { ConsoleVenuesScreen } from '@/features/halls/screens/ConsoleVenuesScreen';

export default function VenuesRoute() {
  return (
    <Needs need="businesses.view">
      <ConsoleVenuesScreen />
    </Needs>
  );
}
