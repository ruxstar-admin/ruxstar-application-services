import { Needs } from '@/features/admin/components/parts';
import { StoresScreen } from '@/features/admin/screens/StoresScreen';

export default function GroceryStoresRoute() {
  return (
    <Needs need="businesses.view">
      <StoresScreen module="grocery" />
    </Needs>
  );
}
