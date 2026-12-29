import { Needs } from '@/features/admin/components/parts';
import { DeliveriesScreen } from '@/features/admin/screens/DeliveriesScreen';

export default function DeliveriesRoute() {
  return (
    <Needs need="orders.view">
      <DeliveriesScreen />
    </Needs>
  );
}
