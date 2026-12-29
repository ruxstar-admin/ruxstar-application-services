import { Needs } from '@/features/admin/components/parts';
import { RefundsScreen } from '@/features/admin/screens/RefundsScreen';

export default function RefundsRoute() {
  return (
    <Needs need="orders.view">
      <RefundsScreen />
    </Needs>
  );
}
