import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { MultiChoiceChips } from '@/components/ui/MultiChoiceChips';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Typography } from '@/constants/theme';
import { DayField } from '@/features/certificates/components/DayField';
import type { CorrectionField, StudentLink } from '@/types/institution';
import { courseEndProblem, FIELD_OPTIONS } from '../lib/enrolment';

interface SheetProps {
  request: StudentLink;
  loading: boolean;
  failure: string | null;
  onCancel: () => void;
}

/** Approves a student, with the day their course ends. Filled in from the matched roster row. */
export function ApproveSheet({ request, loading, failure, onCancel, onApprove }: SheetProps & { onApprove: (courseEndDate: string | null) => void }) {
  const [day, setDay] = useState(request.rosterMatch?.courseEndDate ?? request.enrollmentEnd ?? '');
  const problem = day ? courseEndProblem(day, null) : null;
  return (
    <BottomSheet visible onClose={onCancel} title={`Approve ${request.user.name}?`}>
      <Text style={styles.message}>They become your linked student now. If they are linked to another college, that link ends at the same moment.</Text>
      <DayField label="Course end date (optional)" value={day} onChange={setDay} future optional error={problem ?? undefined} />
      <Text style={styles.small}>On this date your access and revenue share end by themselves. You can extend it later.</Text>
      {failure ? <ErrorBanner message={failure} /> : null}
      <PrimaryButton label="Approve" onPress={() => onApprove(day || null)} loading={loading} disabled={!!problem} />
      <PrimaryButton label="Cancel" variant="outline" onPress={onCancel} disabled={loading} />
    </BottomSheet>
  );
}

/** Sends a request back to the student with what to fix. */
export function CorrectionSheet({ request, loading, failure, onCancel, onSend }: SheetProps & { onSend: (reason: string, fields: CorrectionField[]) => void }) {
  const [fields, setFields] = useState<CorrectionField[]>(() => (request.rosterMatch?.mismatchedFields ?? []).filter((f): f is CorrectionField => FIELD_OPTIONS.some((o) => o.key === f)));
  const [reason, setReason] = useState('');
  return (
    <BottomSheet visible onClose={onCancel} title={`Ask ${request.user.name} for a correction`}>
      <Text style={styles.message}>They get your note, fix the request and send it again. You can’t approve it until they do.</Text>
      <MultiChoiceChips options={FIELD_OPTIONS} value={fields} onChange={setFields} />
      <InputField label="What should they fix?" value={reason} onChangeText={setReason} placeholder="Like: check your roll number" multiline maxLength={300} showCount />
      {failure ? <ErrorBanner message={failure} /> : null}
      <PrimaryButton label="Send back" onPress={() => onSend(reason.trim(), fields)} loading={loading} disabled={reason.trim().length < 5} />
      <PrimaryButton label="Cancel" variant="outline" onPress={onCancel} disabled={loading} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  message: { ...Typography.body, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
});
