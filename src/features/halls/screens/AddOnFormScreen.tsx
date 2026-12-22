import { useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { VendorHallsService } from '@/services/hall-service';
import type { VendorVenue } from '@/types/halls';
import { addOnDraftOf, addOnErrors, emptyAddOn, toAddOnInput, type AddOnDraft } from '../lib/forms';

function Form({ venue, addOnId }: { venue: VendorVenue; addOnId?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const addOn = addOnId ? venue.addOns.find((a) => a.id === addOnId) : undefined;
  const [draft, setDraft] = useState<AddOnDraft>(() => (addOn ? addOnDraftOf(addOn) : emptyAddOn()));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = addOnErrors(draft);
  const err = (field: keyof typeof errors) => (shown ? errors[field] : undefined);
  const set = <K extends keyof AddOnDraft>(key: K, value: AddOnDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) {
      Feedback.error();
      return;
    }
    setBusy('save');
    setFailure(null);
    try {
      const body = toAddOnInput(draft);
      if (addOn) await VendorHallsService.updateAddOn(token, addOn.id, body);
      else await VendorHallsService.addAddOn(token, venue.id, body, { idempotencyKey: attempt.current });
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
    if (!addOn) return;
    setBusy('delete');
    try {
      await VendorHallsService.removeAddOn(token, addOn.id);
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

  const footer = <PrimaryButton label={addOn ? 'Save add-on' : 'Add add-on'} loading={busy === 'save'} onPress={save} />;

  return (
    <ScreenContainer title={addOn ? 'Edit add-on' : 'New add-on'} footer={footer}>
      <InputField label="Name" value={draft.name} onChangeText={(v) => set('name', v)} maxLength={80} placeholder="Like “Stage decoration” or “DJ”" error={err('name')} />
      <InputField
        label="Price (₹)"
        value={draft.price}
        onChangeText={(v) => set('price', v)}
        keyboardType="decimal-pad"
        maxLength={9}
        hint="Once per booking, whatever the guest count."
        error={err('price')}
      />
      <InputField
        label="Description (optional)"
        value={draft.description}
        onChangeText={(v) => set('description', v)}
        multiline
        maxLength={500}
        showCount
        placeholder="What’s included"
        error={err('description')}
      />
      <ToggleRow
        title="Pause bookings"
        subtitle="Customers can’t add it to new bookings. Bookings already made keep it."
        icon="pause-circle-outline"
        value={draft.paused}
        onValueChange={(v) => set('paused', v)}
      />

      {failure ? <ErrorBanner message={failure} /> : null}
      {addOn ? <TextLink muted label="Delete this add-on" onPress={() => setDeleting(true)} /> : null}

      <ConfirmSheet
        visible={deleting}
        title="Delete this add-on?"
        message={`${draft.name || 'This add-on'} will be taken off the venue. Bookings already made keep it as booked.`}
        confirmLabel="Delete"
        loading={busy === 'delete'}
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </ScreenContainer>
  );
}

/** Adding an add-on like decoration to a venue, or changing `addOnId`: one price per booking. */
export function AddOnFormScreen() {
  const token = useAuthToken();
  const { id, addOnId } = useLocalSearchParams<{ id: string; addOnId?: string }>();
  const venue = useAsyncResource(() => VendorHallsService.get(token, id), `venue|${id}`);
  return venue.data ? (
    <Form venue={venue.data} addOnId={addOnId} />
  ) : (
    <ScreenContainer title={addOnId ? 'Edit add-on' : 'New add-on'}>
      <AsyncBoundary loading={venue.loading} error={venue.error} hasData={false} onRetry={venue.reload} skeletonRows={5}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}
