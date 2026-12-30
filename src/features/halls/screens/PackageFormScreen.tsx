import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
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
import { VendorHallsService } from '@/services/hall-service';
import type { Food, PackageKind, VendorVenue } from '@/types/halls';
import { FOOD, FOODS, PACKAGE_KIND } from '../lib/halls';
import { ServicesEditor } from '../components/Services';
import { serviceErrors } from '../lib/services';
import { emptyPackage, packageDraftOf, packageErrors, toPackageInput, type PackageDraft } from '../lib/forms';

const KINDS: PackageKind[] = ['catering', 'hall_only'];

function Form({ venue, packageId }: { venue: VendorVenue; packageId?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const pkg = packageId ? venue.packages.find((p) => p.id === packageId) : undefined;
  const [draft, setDraft] = useState<PackageDraft>(() => (pkg ? packageDraftOf(pkg) : emptyPackage()));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = packageErrors(draft);
  const serviceProblems = serviceErrors(draft.services);
  const err = (field: keyof typeof errors) => (shown ? errors[field] : undefined);
  const set = <K extends keyof PackageDraft>(key: K, value: PackageDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const catering = draft.kind === 'catering';

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length || Object.keys(serviceProblems).length) {
      setFailure('Check what’s marked in red.');
      Feedback.error();
      return;
    }
    setBusy('save');
    setFailure(null);
    try {
      const body = toPackageInput(draft);
      if (pkg) await VendorHallsService.updatePackage(token, pkg.id, body);
      else await VendorHallsService.addPackage(token, venue.id, body, { idempotencyKey: attempt.current });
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
    if (!pkg) return;
    setBusy('delete');
    try {
      await VendorHallsService.removePackage(token, pkg.id);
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

  const footer = <PrimaryButton label={pkg ? 'Save package' : 'Add package'} loading={busy === 'save'} onPress={save} />;

  return (
    <ScreenContainer title={pkg ? 'Edit package' : 'New package'} footer={footer}>
      <Text style={styles.label}>Kind</Text>
      <View style={styles.bleed}>
        <ChoiceChips options={KINDS.map((k) => ({ key: k, label: PACKAGE_KIND[k] }))} value={draft.kind} onChange={(v) => set('kind', v)} secondary />
      </View>
      <Text style={styles.hint}>
        {catering
          ? 'Charged per plate on top of the hall’s session price, for the guests the customer says are coming.'
          : 'Just the hall at its session price, with what’s listed. Customers can always book the hall alone, so add this only to describe what comes with it.'}
      </Text>

      <InputField
        label="Name"
        value={draft.name}
        onChangeText={(v) => set('name', v)}
        maxLength={80}
        placeholder={catering ? 'Like “South Indian veg meals”' : 'Like “Hall with basic decor”'}
        error={err('name')}
      />

      {catering ? (
        <>
          <Text style={styles.label}>Food</Text>
          <View style={styles.bleed}>
            <ChoiceChips<Food | ''> options={FOODS.map((f) => ({ key: f, label: FOOD[f] }))} value={draft.food ?? ''} onChange={(v) => v && set('food', v)} secondary />
          </View>
          {err('food') ? <Text style={styles.error}>{err('food')}</Text> : null}
          <View style={styles.pair}>
            <View style={styles.half}>
              <InputField label="Price a plate (₹)" value={draft.platePrice} onChangeText={(v) => set('platePrice', v)} keyboardType="decimal-pad" maxLength={8} error={err('platePrice')} />
            </View>
            <View style={styles.half}>
              <InputField
                label="Fewest plates"
                value={draft.minPlates}
                onChangeText={(v) => set('minPlates', v)}
                keyboardType="number-pad"
                maxLength={6}
                hint="Optional"
                error={err('minPlates')}
              />
            </View>
          </View>
          <Text style={styles.hint}>Smaller parties are charged for the fewest plates.</Text>
        </>
      ) : null}

      <InputField
        label={catering ? 'Menu (optional)' : 'What’s included (optional)'}
        value={draft.menu}
        onChangeText={(v) => set('menu', v)}
        multiline
        maxLength={2000}
        showCount
        placeholder={catering ? 'Welcome drink, 2 starters, rice, curries, dessert…' : 'Chairs, stage, basic lighting…'}
        error={err('menu')}
      />

      <ServicesEditor list={draft.services} onChange={(services) => set('services', services)} error={(field) => (shown ? serviceProblems[field] : undefined)} />

      <ToggleRow
        title="Pause bookings"
        subtitle="Customers can’t pick it for new bookings. Bookings already made stay."
        icon="pause-circle-outline"
        value={draft.paused}
        onValueChange={(v) => set('paused', v)}
      />

      {failure ? <ErrorBanner message={failure} /> : null}
      {pkg ? <TextLink muted label="Delete this package" onPress={() => setDeleting(true)} /> : null}

      <ConfirmSheet
        visible={deleting}
        title="Delete this package?"
        message={`${draft.name || 'This package'} will be taken off the venue. Bookings already made keep it as booked.`}
        confirmLabel="Delete"
        loading={busy === 'delete'}
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </ScreenContainer>
  );
}

/** Adding a package to a venue, or changing `packageId`: hall only, or catering priced by the plate. */
export function PackageFormScreen() {
  const token = useAuthToken();
  const { id, packageId } = useLocalSearchParams<{ id: string; packageId?: string }>();
  const venue = useAsyncResource(() => VendorHallsService.get(token, id), `venue|${id}`);
  return venue.data ? (
    <Form venue={venue.data} packageId={packageId} />
  ) : (
    <ScreenContainer title={packageId ? 'Edit package' : 'New package'}>
      <AsyncBoundary loading={venue.loading} error={venue.error} hasData={false} onRetry={venue.reload} skeletonRows={5}>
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
