import { useLocalSearchParams } from 'expo-router';
import { moduleRoute } from '@/features/appointments/components/ModuleRoute';
import { PlaceFormScreen } from '@/features/appointments/screens/PlaceFormScreen';
import type { ApptModule } from '@/types/appointments';

export default moduleRoute(function EditPlaceRoute({ module }: { module: ApptModule }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlaceFormScreen module={module} placeId={id} />;
});
