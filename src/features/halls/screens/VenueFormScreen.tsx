import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { MultiChoiceChips } from '@/components/ui/MultiChoiceChips';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Stepper } from '@/components/ui/Stepper';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { HallsService, VendorHallsService } from '@/services/hall-service';
import type { HallAmenity, HallsRules, VendorVenue } from '@/types/halls';
import { AMENITIES, AMENITY } from '../lib/halls';
import { emptyVenue, toVenueInput, venueDraftOf, venueErrors, type VenueDraft } from '../lib/forms';

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

function Form({ rules, venue, businessId }: { rules: HallsRules; venue?: VendorVenue; businessId?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const [draft, setDraft] = useState<VenueDraft>(() => (venue ? venueDraftOf(venue) : emptyVenue(rules)));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = venueErrors(draft, rules);
  const err = (field: keyof typeof errors) => (shown ? errors[field] : undefined);
  const set = <K extends keyof VenueDraft>(key: K, value: VenueDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const halfPercent = venue?.refunds.halfPercent ?? rules.halfPercent;
  const advanceOptions = Array.from({ length: rules.maxAdvancePercent - rules.minAdvancePercent + 1 }, (_, i) => rules.minAdvancePercent + i).map((n) => ({
    key: String(n),
    label: n === 100 ? '100% (paid in full)' : `${n}%`,
  }));

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) {
      Feedback.error();
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const body = toVenueInput(draft);
      if (venue) {
        await VendorHallsService.update(token, venue.id, body);
        Feedback.success();
        router.back();
      } else {
        const created = await VendorHallsService.create(token, businessId!, body, { idempotencyKey: attempt.current });
        Feedback.success();
        router.replace({ pathname: '/(vendor)/venues/[id]', params: { id: created.id, fresh: '1' } });
      }
    } catch (e) {
      Feedback.error();
      setFailure(errorText(e));
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
    } finally {
      setBusy(false);
    }
  };

  const footer = <PrimaryButton label={venue ? 'Save changes' : 'Save as draft'} loading={busy} onPress={save} />;

  return (
    <ScreenContainer title={venue ? 'Edit venue' : 'New venue'} footer={footer}>
      <InputField label="Venue name" value={draft.name} onChangeText={(v) => set('name', v)} maxLength={80} placeholder="Like “Lotus Convention Centre”" error={err('name')} />
      <InputField
        label="About the venue (optional)"
        value={draft.description}
        onChangeText={(v) => set('description', v)}
        multiline
        maxLength={2000}
        showCount
        placeholder="Occasions you host, decor, parking, anything guests should know"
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

      <Text style={styles.label}>What the venue has</Text>
      <MultiChoiceChips options={AMENITIES.map((a) => ({ key: a, label: AMENITY[a].label }))} value={draft.amenities} onChange={(v: HallAmenity[]) => set('amenities', v)} />

      <Text style={styles.label}>Payment</Text>
      <KeyedSelectField
        label="Advance paid online when booking"
        value={String(draft.advancePercent)}
        options={advanceOptions}
        onChange={(v) => set('advancePercent', Number(v))}
        hint="Customers pay this share and the platform fee to confirm the date."
        error={err('advance')}
      />
      {draft.advancePercent < 100 ? (
        <>
          <View style={styles.stepRow}>
            <Text style={styles.stepText}>The rest is due this many days before the event</Text>
            <Stepper
              label="Days before the event the balance is due"
              value={draft.balanceDueDays}
              min={rules.minBalanceDueDays}
              max={rules.maxBalanceDueDays}
              onChange={(v) => set('balanceDueDays', v)}
            />
          </View>
          <Text style={styles.hint}>{`Customers pay the balance online by then. Events booked within ${days(draft.balanceDueDays)} are paid in full up front.`}</Text>
        </>
      ) : null}
      {err('balance') ? <ErrorBanner message={err('balance')!} /> : null}

      <Text style={styles.label}>Extra charges and deposit</Text>
      <InputField label="Electricity (₹, optional)" value={draft.electricity} onChangeText={(v) => set('electricity', v)} keyboardType="decimal-pad" maxLength={9} hint="Empty when it’s in the hall’s price" error={err('electricity')} />
      <InputField label="Cleaning (₹, optional)" value={draft.cleaning} onChangeText={(v) => set('cleaning', v)} keyboardType="decimal-pad" maxLength={9} hint="Empty when it’s in the hall’s price" error={err('cleaning')} />
      <InputField label="Refundable deposit (₹, optional)" value={draft.deposit} onChangeText={(v) => set('deposit', v)} keyboardType="decimal-pad" maxLength={9} error={err('deposit')} />
      <Text style={styles.hint}>
        Charges are added to every booking. The deposit is paid with the balance and Ruxstar holds it. It goes back 48 hours after the event, unless you report damage by then and Ruxstar agrees.
      </Text>

      <Text style={styles.label}>Refunds when a customer cancels</Text>
      <View style={styles.stepRow}>
        <Text style={styles.stepText}>Full refund up to this many days before</Text>
        <Stepper label="Days before for a full refund" value={draft.fullDays} min={rules.minFullDays} max={rules.maxFullDays} onChange={(v) => set('fullDays', v)} />
      </View>
      <View style={styles.stepRow}>
        <Text style={styles.stepText}>{`${halfPercent}% back up to this many days before`}</Text>
        <Stepper label={`Days before for a ${halfPercent}% refund`} value={draft.halfDays} min={0} max={draft.fullDays} onChange={(v) => set('halfDays', v)} />
      </View>
      <Text style={styles.hint}>
        {halfPercent > 0 && draft.halfDays < draft.fullDays
          ? `Cancel ${days(draft.fullDays)}+ before: all back. ${draft.halfDays}–${days(draft.fullDays)}: ${halfPercent}% back. Later: nothing back.`
          : `Cancel ${days(draft.fullDays)}+ before: all back. Later: nothing back.`}
      </Text>
      {err('refunds') ? <ErrorBanner message={err('refunds')!} /> : null}

      <Text style={styles.hint}>
        {`Ruxstar keeps ${rules.commissionBps / 100}% of each booking.${rules.platformFee ? ` Customers also pay a ${money(rules.platformFee)} platform fee.` : ''}`}
      </Text>
      {venue ? null : <Text style={styles.hint}>It’s saved as a draft. Add photos, halls and packages, then publish it from the next screen.</Text>}
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

/** Adding a venue for `businessId`, or changing `venueId`. A new one is saved as a draft. */
export function VenueFormScreen({ businessId, venueId: id }: { businessId?: string; venueId?: string }) {
  const token = useAuthToken();
  const rules = useAsyncResource(() => HallsService.rules(token), 'halls-rules');
  const venue = useAsyncResource(() => (id ? VendorHallsService.get(token, id) : Promise.resolve(null)), id ?? 'new');
  const ready = rules.data && (!id || venue.data);
  return ready ? (
    <Form rules={rules.data!} venue={venue.data ?? undefined} businessId={businessId} />
  ) : (
    <ScreenContainer title={id ? 'Edit venue' : 'New venue'}>
      <AsyncBoundary
        loading={rules.loading || venue.loading}
        error={rules.error ?? venue.error}
        hasData={false}
        onRetry={() => {
          rules.reload();
          venue.reload();
        }}
        skeletonRows={4}
      >
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  hint: { ...Typography.caption, color: Brand.textMuted },
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  stepText: { ...Typography.body, fontSize: 15, color: Brand.text, flex: 1 },
});
