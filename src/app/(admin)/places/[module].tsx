import { Needs } from '@/features/admin/components/parts';
import { moduleRoute } from '@/features/appointments/components/ModuleRoute';
import { ConsolePlacesScreen } from '@/features/appointments/screens/ConsolePlacesScreen';
import type { ApptModule } from '@/types/appointments';

export default moduleRoute(function PlacesRoute({ module }: { module: ApptModule }) {
  return (
    <Needs need="businesses.view">
      <ConsolePlacesScreen module={module} />
    </Needs>
  );
});
