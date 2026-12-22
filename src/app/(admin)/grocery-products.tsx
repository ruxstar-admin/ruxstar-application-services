import { Needs } from '@/features/admin/components/parts';
import { StoreProductsScreen } from '@/features/admin/screens/StoreProductsScreen';

export default function GroceryProductsRoute() {
  return (
    <Needs need="businesses.view">
      <StoreProductsScreen module="grocery" />
    </Needs>
  );
}
