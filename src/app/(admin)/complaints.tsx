import { useLocalSearchParams } from 'expo-router';
import { Needs } from '@/features/admin/components/parts';
import { ComplaintsScreen } from '@/features/admin/screens/ComplaintsScreen';

export default function ComplaintsRoute() {
  const { propertyId } = useLocalSearchParams<{ propertyId?: string }>();
  return (
    <Needs need="orders.view">
      <ComplaintsScreen propertyId={propertyId} />
    </Needs>
  );
}
