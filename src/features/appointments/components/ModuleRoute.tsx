import type { ComponentType } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import type { ApptModule } from '@/types/appointments';
import { isApptModule } from '../lib/appointments';

/** A route under `[module]`: the salon or clinic screen, or not found for anything else in the link. */
export function moduleRoute(Screen: ComponentType<{ module: ApptModule }>) {
  return function ModuleRoute() {
    const { module } = useLocalSearchParams<{ module: string }>();
    if (isApptModule(module)) return <Screen module={module} />;
    return (
      <ScreenContainer title="Not found">
        <EmptyState icon="help-circle-outline" title="This page doesn’t exist" message="The link may be old. Go back and try again." />
      </ScreenContainer>
    );
  };
}
