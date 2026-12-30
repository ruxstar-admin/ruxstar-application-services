import { Needs } from '@/features/admin/components/parts';
import { PodOrdersScreen } from '@/features/admin/screens/PodOrdersScreen';

export default function PodOrdersRoute() {
  return (
    <Needs need="orders.view">
      <PodOrdersScreen />
    </Needs>
  );
}
