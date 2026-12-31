import { Needs } from '@/features/admin/components/parts';
import { EarningsScreen } from '@/features/admin/screens/EarningsScreen';

export default function EarningsRoute() {
  return (
    <Needs need="payouts.view">
      <EarningsScreen />
    </Needs>
  );
}
