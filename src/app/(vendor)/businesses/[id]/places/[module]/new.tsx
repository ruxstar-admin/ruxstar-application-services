import { useLocalSearchParams } from 'expo-router';
import { moduleRoute } from '@/features/appointments/components/ModuleRoute';
import { PlaceFormScreen } from '@/features/appointments/screens/PlaceFormScreen';
import type { ApptModule } from '@/types/appointments';

/** The business id comes in as `id`; the form reads it as `businessId`. */
export default moduleRoute(function NewPlaceRoute({ module }: { module: ApptModule }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlaceFormScreen module={module} businessId={id} />;
});
