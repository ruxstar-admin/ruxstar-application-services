import { Needs } from '@/features/admin/components/parts';
import { ConsoleVenueScreen } from '@/features/halls/screens/ConsoleVenueScreen';

export default function VenueRoute() {
  return (
    <Needs need="businesses.view">
      <ConsoleVenueScreen />
    </Needs>
  );
}
