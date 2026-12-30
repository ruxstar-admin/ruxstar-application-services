import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { MultiChoiceChips } from '@/components/ui/MultiChoiceChips';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Stepper } from '@/components/ui/Stepper';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { WeekHours } from '@/features/turf/components/WeekHours';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { appointmentsOf, vendorAppointmentsOf } from '@/services/appointment-service';
import type { ApptAmenity, ApptModule, ApptRules, Audience, VendorPlace } from '@/types/appointments';
import { AMENITIES, AMENITY, AUDIENCE, AUDIENCES, WORDS } from '../lib/appointments';
import { buffersUpTo, emptyPlace, placeDraftOf, placeErrors, toPlaceInput, type PlaceDraft } from '../lib/forms';

const CHANGE_OPTIONS = [
  { key: 'no', label: 'Not allowed' },
  { key: '12', label: 'Up to 12 hours before' },
  { key: '24', label: 'Up to 24 hours before' },
];

const NAME_HINT: Record<ApptModule, string> = { salon: 'Like “Glow Studio, Kondapur”', clinic: 'Like “Sunrise Family Clinic, Kondapur”' };
const ABOUT_HINT: Record<ApptModule, string> = { salon: 'What you’re known for, brands you use, anything to know', clinic: 'Specialities, facilities, anything patients should know' };

function Form({ module, rules, place, businessId }: { module: ApptModule; rules: ApptRules; place?: VendorPlace; businessId?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const [draft, setDraft] = useState<PlaceDraft>(() => (place ? placeDraftOf(place) : emptyPlace(rules)));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = placeErrors(draft, rules, module, words);
  const err = (field: keyof typeof errors) => (shown ? errors[field] : undefined);
  const set = <K extends keyof PlaceDraft>(key: K, value: PlaceDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const halfPercent = place?.refunds.halfPercent ?? rules.halfPercent;
  const title = place ? `Edit ${words.place}` : `New ${words.place}`;

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) {
      Feedback.error();
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const body = toPlaceInput(draft, module);
      if (place) {
        await vendorAppointmentsOf(module).update(token, place.id, body);
        Feedback.success();
        router.back();
      } else {
        const created = await vendorAppointmentsOf(module).create(token, businessId!, body, { idempotencyKey: attempt.current });
        Feedback.success();
        router.replace({ pathname: '/(vendor)/places/[module]/[id]', params: { module, id: created.id, fresh: '1' } });
      }
    } catch (e) {
      Feedback.error();
      setFailure(errorText(e));
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
    } finally {
      setBusy(false);
    }
  };

  const footer = <PrimaryButton label={place ? 'Save changes' : 'Save as draft'} loading={busy} onPress={save} />;

  return (
    <ScreenContainer title={title} footer={footer}>
      <InputField label={`${words.Place} name`} value={draft.name} onChangeText={(v) => set('name', v)} maxLength={80} placeholder={NAME_HINT[module]} error={err('name')} />
      <InputField
        label={`About the ${words.place} (optional)`}
        value={draft.description}
        onChangeText={(v) => set('description', v)}
        multiline
        maxLength={2000}
        showCount
        placeholder={ABOUT_HINT[module]}
      />
      <InputField label="Address" value={draft.address} onChangeText={(v) => set('address', v)} maxLength={200} placeholder="Building, street, area" error={err('address')} />
      <View style={styles.pair}>
        <View style={styles.half}>
          <InputField label="City" value={draft.city} onChangeText={(v) => set('city', v)} maxLength={60} autoCapitalize="words" error={err('city')} />
        </View>
        <View style={styles.half}>
          <InputField label="Pincode (optional)" value={draft.pincode} onChangeText={(v) => set('pincode', v)} keyboardType="number-pad" maxLength={6} error={err('pincode')} />
        </View>
      </View>

      {module === 'salon' ? (
        <>
          <Text style={styles.label}>Who it’s for</Text>
          <View style={styles.bleed}>
            <ChoiceChips<Audience | ''> options={AUDIENCES.map((a) => ({ key: a, label: AUDIENCE[a] }))} value={draft.audience ?? ''} onChange={(a) => a && set('audience', a)} secondary />
          </View>
          <Text style={styles.hint}>Customers looking for women or men also find unisex salons.</Text>
        </>
      ) : (
        <InputField
          label="Registration number"
          value={draft.registration}
          onChangeText={(v) => set('registration', v)}
          maxLength={60}
          autoCapitalize="characters"
          autoCorrect={false}
          hint="From your state’s clinical establishments register. You need it to publish."
          error={err('registration')}
        />
      )}

      <Text style={styles.label}>{`What the ${words.place} has`}</Text>
      <MultiChoiceChips options={AMENITIES[module].map((a) => ({ key: a, label: AMENITY[a].label }))} value={draft.amenities} onChange={(v: ApptAmenity[]) => set('amenities', v)} />

      <Text style={styles.label}>Opening hours</Text>
      <WeekHours hours={draft.hours} onChange={(v) => set('hours', v)} error={err('hours')} />
      <Text style={styles.hint}>{`Each ${words.staff} takes bookings only within these hours and their own.`}</Text>

      <KeyedSelectField
        label="Gap after each appointment"
        value={String(draft.bufferMinutes)}
        options={buffersUpTo(rules.maxBufferMinutes)}
        onChange={(v) => set('bufferMinutes', Number(v))}
        hint={`Time to clean up and get ready; nobody can book the ${words.staff} during it.`}
      />

      <Text style={styles.label}>{`Refunds when a ${words.customer} cancels`}</Text>
      <View style={styles.stepRow}>
        <Text style={styles.stepText}>Full refund up to this many hours before</Text>
        <Stepper label="Hours before for a full refund" value={draft.fullHours} min={rules.minFullHours} max={rules.maxFullHours} onChange={(v) => set('fullHours', v)} />
      </View>
      <View style={styles.stepRow}>
        <Text style={styles.stepText}>{`${halfPercent}% back up to this many hours before`}</Text>
        <Stepper label={`Hours before for a ${halfPercent}% refund`} value={draft.halfHours} min={0} max={draft.fullHours} onChange={(v) => set('halfHours', v)} />
      </View>
      <Text style={styles.hint}>
        {draft.halfHours > 0 && draft.halfHours < draft.fullHours
          ? `Cancel ${draft.fullHours}+ hours before: all back. ${draft.halfHours}–${draft.fullHours} hours: ${halfPercent}% back. Later: nothing back.`
          : `Cancel ${draft.fullHours}+ hours before: all back. Later: nothing back.`}
      </Text>
      {err('refunds') ? <ErrorBanner message={err('refunds')!} /> : null}

      <KeyedSelectField
        label={`Let ${words.customer}s change their time`}
        value={draft.changeHours ? String(draft.changeHours) : 'no'}
        options={CHANGE_OPTIONS}
        onChange={(v) => set('changeHours', v === '12' ? 12 : v === '24' ? 24 : null)}
        hint={`Once per appointment, with the same ${words.staff}, ${words.services} and price. Appointments already booked keep the rule they were booked with.`}
      />

      <Text style={styles.hint}>
        {`Ruxstar keeps ${rules.commissionBps / 100}% of each appointment.${rules.platformFee ? ` ${words.Customer}s also pay a ${money(rules.platformFee)} platform fee.` : ''}`}
      </Text>
      {place ? null : <Text style={styles.hint}>{`It’s saved as a draft. Add photos, ${words.staffs} and ${words.services}, then publish it from the next screen.`}</Text>}
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** Adding a salon or clinic for `businessId`, or changing `placeId`. A new one is saved as a draft. */
export function PlaceFormScreen({ module, businessId, placeId: id }: { module: ApptModule; businessId?: string; placeId?: string }) {
  const token = useAuthToken();
  const words = WORDS[module];
  const rules = useAsyncResource(() => appointmentsOf(module).rules(token), `${module}-rules`);
  const place = useAsyncResource(() => (id ? vendorAppointmentsOf(module).get(token, id) : Promise.resolve(null)), id ?? 'new');
  const ready = rules.data && (!id || place.data);
  return ready ? (
    <Form module={module} rules={rules.data!} place={place.data ?? undefined} businessId={businessId} />
  ) : (
    <ScreenContainer title={id ? `Edit ${words.place}` : `New ${words.place}`}>
      <AsyncBoundary
        loading={rules.loading || place.loading}
        error={rules.error ?? place.error}
        hasData={false}
        onRetry={() => {
          rules.reload();
          place.reload();
        }}
        skeletonRows={4}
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
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  stepText: { ...Typography.body, fontSize: 15, color: Brand.text, flex: 1 },
});
