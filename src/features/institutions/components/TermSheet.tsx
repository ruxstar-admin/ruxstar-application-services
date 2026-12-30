import { useState } from 'react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { DayField } from '@/features/certificates/components/DayField';
import { termProblem, yearFromNow } from '../lib/ambassadors';

/** The last day of an ambassador's term. Mount it to open it. */
export function TermSheet({
  title,
  confirmLabel,
  from,
  loading,
  failure,
  onSave,
  onCancel,
}: {
  title: string;
  confirmLabel: string;
  /** The day it ends on now. */
  from?: string;
  loading: boolean;
  failure: string | null;
  onSave: (until: string) => void;
  onCancel: () => void;
}) {
  const [day, setDay] = useState(() => from ?? yearFromNow());
  const problem = day ? termProblem(day) : null;
  return (
    <BottomSheet visible onClose={onCancel} title={title}>
      <DayField label="Last day of the term" value={day} onChange={setDay} future error={problem ?? undefined} />
      {failure ? <ErrorBanner message={failure} /> : null}
      <PrimaryButton label={confirmLabel} onPress={() => onSave(day)} loading={loading} disabled={!day || !!problem} />
      <PrimaryButton label="Cancel" variant="outline" onPress={onCancel} disabled={loading} />
    </BottomSheet>
  );
}
