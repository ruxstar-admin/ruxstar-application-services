import { Needs } from '@/features/admin/components/parts';
import { StoreOrdersScreen } from '@/features/admin/screens/StoreOrdersScreen';

export default function GroceryOrdersRoute() {
  return (
    <Needs need="orders.view">
      <StoreOrdersScreen module="grocery" />
    </Needs>
  );
}
