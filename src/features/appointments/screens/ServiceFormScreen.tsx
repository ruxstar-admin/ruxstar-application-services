import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { MultiChoiceChips } from '@/components/ui/MultiChoiceChips';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { appointmentsOf, vendorAppointmentsOf } from '@/services/appointment-service';
import type { ApptCategory, ApptModule, VendorPlace } from '@/types/appointments';
import { WORDS } from '../lib/appointments';
import { LENGTHS, emptyService, serviceDraftOf, serviceErrors, toServiceInput, type ServiceDraft } from '../lib/forms';

const NAME_HINT: Record<ApptModule, string> = { salon: 'Like “Haircut and blow-dry”', clinic: 'Like “General consultation”' };

function Form({ module, place, categories, serviceId }: { module: ApptModule; place: VendorPlace; categories: ApptCategory[]; serviceId?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const api = vendorAppointmentsOf(module);
  const service = serviceId ? place.serviceList.find((s) => s.id === serviceId) : undefined;
  const [draft, setDraft] = useState<ServiceDraft>(() => (service ? serviceDraftOf(service) : emptyService()));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = serviceErrors(draft, words);
  const err = (field: keyof typeof errors) => (shown ? errors[field] : undefined);
  const set = <K extends keyof ServiceDraft>(key: K, value: ServiceDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const title = service ? `Edit ${words.service}` : `New ${words.service}`;
  const staffChips = place.staffList.map((p) => ({ key: p.id, label: p.name }));

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) {
      Feedback.error();
      return;
    }
    setBusy('save');
    setFailure(null);
    try {
      const body = toServiceInput(draft);
      if (service) await api.updateService(token, service.id, body);
      else await api.addService(token, place.id, body, { idempotencyKey: attempt.current });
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
    if (!service) return;
    setBusy('delete');
    try {
      await api.removeService(token, service.id);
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

  const footer = <PrimaryButton label={service ? `Save ${words.service}` : `Add ${words.service}`} loading={busy === 'save'} onPress={save} />;

  return (
    <ScreenContainer title={title} footer={footer}>
      <InputField label="Name" value={draft.name} onChangeText={(v) => set('name', v)} maxLength={80} placeholder={NAME_HINT[module]} error={err('name')} />

      <Text style={styles.label}>{module === 'clinic' ? 'Speciality' : 'Kind'}</Text>
      <View style={styles.bleed}>
        <ChoiceChips options={categories.map((c) => ({ key: c.key, label: c.name }))} value={draft.category} onChange={(v) => set('category', v)} secondary />
      </View>
      {err('category') ? <Text style={styles.error}>{err('category')}</Text> : null}

      <View style={styles.pair}>
        <View style={styles.half}>
          <KeyedSelectField label="How long" value={String(draft.minutes)} options={LENGTHS} onChange={(v) => set('minutes', Number(v))} />
        </View>
        <View style={styles.half}>
          <InputField label="Price (₹)" value={draft.price} onChangeText={(v) => set('price', v)} keyboardType="decimal-pad" maxLength={9} error={err('price')} />
        </View>
      </View>
      <InputField label="Description (optional)" value={draft.description} onChangeText={(v) => set('description', v)} multiline maxLength={500} showCount />

      <Text style={styles.label}>Who does it</Text>
      {staffChips.length ? (
        <>
          <MultiChoiceChips options={staffChips} value={draft.staffIds} onChange={(v) => set('staffIds', v)} />
          <Text style={styles.hint}>{draft.staffIds.length ? `Only the ${words.staffs} ticked take it.` : `Nobody ticked: every ${words.staff} takes it, including ones you add later.`}</Text>
        </>
      ) : (
        <Text style={styles.hint}>{`Every ${words.staff} takes it. Add ${words.staffs} to pick who.`}</Text>
      )}

      <ToggleRow
        title="Pause bookings"
        subtitle={`${words.Customer}s still see it but can’t book it. Appointments already made stay.`}
        icon="pause-circle-outline"
        value={draft.paused}
        onValueChange={(v) => set('paused', v)}
      />

      {failure ? <ErrorBanner message={failure} /> : null}
      {service ? <TextLink muted label={`Delete this ${words.service}`} onPress={() => setDeleting(true)} /> : null}

      <ConfirmSheet
        visible={deleting}
        title={`Delete this ${words.service}?`}
        message={`${draft.name || `This ${words.service}`} will be taken off the ${words.place}. One with appointments still to come can’t be deleted; pause it instead.`}
        confirmLabel="Delete"
        loading={busy === 'delete'}
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </ScreenContainer>
  );
}

/** Adding a service or consultation to a place, or changing `serviceId`: kind, length, price and who does it. */
export function ServiceFormScreen({ module }: { module: ApptModule }) {
  const token = useAuthToken();
  const { id, serviceId } = useLocalSearchParams<{ id: string; serviceId?: string }>();
  const words = WORDS[module];
  const place = useAsyncResource(() => vendorAppointmentsOf(module).get(token, id), `${module}|${id}`);
  const categories = useAsyncResource(() => appointmentsOf(module).categories(token), `${module}-categories`);
  return place.data && categories.data ? (
    <Form module={module} place={place.data} categories={categories.data} serviceId={serviceId} />
  ) : (
    <ScreenContainer title={serviceId ? `Edit ${words.service}` : `New ${words.service}`}>
      <AsyncBoundary
        loading={place.loading || categories.loading}
        error={place.error ?? categories.error}
        hasData={false}
        onRetry={() => {
          place.reload();
          categories.reload();
        }}
        skeletonRows={5}
      >
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -Spacing.three },
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  hint: { ...Typography.caption, color: Brand.textMuted },
  error: { ...Typography.caption, color: Brand.error },
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
});
