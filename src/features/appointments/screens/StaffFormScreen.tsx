import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Stepper } from '@/components/ui/Stepper';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { WeekHours, type HoursWords } from '@/features/turf/components/WeekHours';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { vendorAppointmentsOf } from '@/services/appointment-service';
import type { ApptModule, VendorPlace } from '@/types/appointments';
import { WORDS } from '../lib/appointments';
import { emptyStaff, staffDraftOf, staffErrors, toStaffInput, type StaffDraft } from '../lib/forms';

const WORKING: HoursWords = { on: 'Working', off: 'Day off', from: 'Starts', to: 'Finishes' };
const TITLE_HINT: Record<ApptModule, string> = { salon: 'Like “Senior stylist” or “Nail artist”', clinic: 'Like “MBBS, MD · General physician”' };
const ABOUT_HINT: Record<ApptModule, string> = { salon: 'Experience, what they’re best at', clinic: 'Experience, languages, what they treat' };

function Form({ module, place, staffId }: { module: ApptModule; place: VendorPlace; staffId?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const api = vendorAppointmentsOf(module);
  const person = staffId ? place.staffList.find((p) => p.id === staffId) : undefined;
  const [draft, setDraft] = useState<StaffDraft>(() => (person ? staffDraftOf(person) : emptyStaff(place.hours)));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = staffErrors(draft, words);
  const err = (field: keyof typeof errors) => (shown ? errors[field] : undefined);
  const set = <K extends keyof StaffDraft>(key: K, value: StaffDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const title = person ? `Edit ${words.staff}` : `New ${words.staff}`;

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) {
      Feedback.error();
      return;
    }
    setBusy('save');
    setFailure(null);
    try {
      const body = toStaffInput(draft);
      if (person) await api.updateStaff(token, person.id, body);
      else await api.addStaff(token, place.id, body, { idempotencyKey: attempt.current });
      Feedback.success();
      router.back();
    } catch (e) {
      Feedback.error();
      setFailure(errorText(e));
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!person) return;
    setBusy('delete');
    try {
      await api.removeStaff(token, person.id);
      Feedback.success();
      setDeleting(false);
      router.back();
    } catch (e) {
      Feedback.error();
      setDeleting(false);
      setFailure(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const footer = <PrimaryButton label={person ? `Save ${words.staff}` : `Add ${words.staff}`} loading={busy === 'save'} onPress={save} />;

  return (
    <ScreenContainer title={title} footer={footer}>
      <InputField label="Name" value={draft.name} onChangeText={(v) => set('name', v)} maxLength={60} autoCapitalize="words" error={err('name')} />
      <InputField label={module === 'clinic' ? 'Qualifications and speciality (optional)' : 'Role (optional)'} value={draft.title} onChangeText={(v) => set('title', v)} maxLength={80} placeholder={TITLE_HINT[module]} />
      <InputField label="About (optional)" value={draft.about} onChangeText={(v) => set('about', v)} multiline maxLength={500} showCount placeholder={ABOUT_HINT[module]} />

      <Text style={styles.label}>Working hours</Text>
      <WeekHours hours={draft.hours} onChange={(v) => set('hours', v)} error={err('hours')} words={WORKING} />
      <Text style={styles.hint}>{`Only the part inside the ${words.place}’s hours can be booked.`}</Text>

      <View style={styles.stepRow}>
        <Text style={styles.label}>{`${words.Customer}s at the same time`}</Text>
        <Stepper label={`${words.Customer}s at the same time`} value={draft.seats} min={1} max={20} onChange={(v) => set('seats', v)} />
      </View>
      <Text style={styles.hint}>
        {module === 'salon' ? 'Like 4 if 4 chairs or cabins can be used at once. Each time stays open until this many people book it.' : 'Usually 1. Each time stays open until this many people book it.'}
      </Text>

      <ToggleRow
        title="Pause bookings"
        subtitle={`${words.Customer}s can’t book them for now. Appointments already made stay.`}
        icon="pause-circle-outline"
        value={draft.paused}
        onValueChange={(v) => set('paused', v)}
      />

      {failure ? <ErrorBanner message={failure} /> : null}
      {person ? <TextLink muted label={`Remove this ${words.staff}`} onPress={() => setDeleting(true)} /> : null}

      <ConfirmSheet
        visible={deleting}
        title={`Remove this ${words.staff}?`}
        message={`${draft.name || `This ${words.staff}`} will be taken off the ${words.place}. Someone with appointments still to come can’t be removed; pause them instead.`}
        confirmLabel="Remove"
        loading={busy === 'delete'}
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </ScreenContainer>
  );
}

/** Adding a stylist or doctor to a place, or changing `staffId`: name, title and working hours. */
export function StaffFormScreen({ module }: { module: ApptModule }) {
  const token = useAuthToken();
  const { id, staffId } = useLocalSearchParams<{ id: string; staffId?: string }>();
  const words = WORDS[module];
  const place = useAsyncResource(() => vendorAppointmentsOf(module).get(token, id), `${module}|${id}`);
  return place.data ? (
    <Form module={module} place={place.data} staffId={staffId} />
  ) : (
    <ScreenContainer title={staffId ? `Edit ${words.staff}` : `New ${words.staff}`}>
      <AsyncBoundary loading={place.loading} error={place.error} hasData={false} onRetry={place.reload} skeletonRows={5}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three },
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  hint: { ...Typography.caption, color: Brand.textMuted },
});
