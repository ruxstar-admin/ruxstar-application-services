import { Needs } from '@/features/admin/components/parts';
import { moduleRoute } from '@/features/appointments/components/ModuleRoute';
import { ConsolePlaceScreen } from '@/features/appointments/screens/ConsolePlaceScreen';
import type { ApptModule } from '@/types/appointments';

export default moduleRoute(function PlaceRoute({ module }: { module: ApptModule }) {
  return (
    <Needs need="businesses.view">
      <ConsolePlaceScreen module={module} />
    </Needs>
  );
});
