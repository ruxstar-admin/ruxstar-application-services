import { useState } from 'react';
import { WhoDelivers } from '@/features/vendor/components/Sending';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Stepper } from '@/components/ui/Stepper';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useBusinessCatalog } from '@/features/vendor/hooks/use-business-catalog';
import { paiseOf, rupeeInput, rupeesText } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { VendorGroceryService } from '@/services/grocery-service';
import { VendorStoreService } from '@/services/store-service';
import type { GrocerySetupOne } from '@/types/grocery';
import type { StoreModule, StoreSetup, StoreSetupOne } from '@/types/store';
import { DeliveryTimesFields } from '../components/DeliveryTimesFields';
import { useGroceryRules } from '../hooks/use-store-rules';
import { deliveryTimesBody, deliveryTimesOf, deliveryTimesProblem } from '../lib/grocery-forms';
import { STORE_WORDS } from '../lib/module';
import { deliveryFeeText } from '../lib/store';

const MAX_RADIUS_KM = 50;
const NOTES_MAX = 1000;

type Setup = StoreSetupOne | GrocerySetupOne;
const isGrocery = (setup: Setup): setup is GrocerySetupOne => 'slots' in setup;

interface FormProps {
  businessId: string;
  setup: Setup;
  feeMax: { base: number; perKm: number };
  maxSlots: number;
  module: StoreModule;
  onSaved: () => void;
}

function Form({ businessId, setup, feeMax, maxSlots, module, onSaved }: FormProps) {
  const token = useAuthToken();
  const { place } = STORE_WORDS[module];
  const [times, setTimes] = useState(() => (isGrocery(setup) ? deliveryTimesOf(setup) : null));
  const [delivery, setDelivery] = useState(setup.delivery);
  const [own, setOwn] = useState(setup.ownDelivery ?? true);
  const [pickup, setPickup] = useState(setup.pickup);
  const [anywhere, setAnywhere] = useState(setup.radiusKm === null);
  const [radius, setRadius] = useState(setup.radiusKm ?? 5);
  const [feeBase, setFeeBase] = useState(setup.deliveryFee.base ? rupeesText(setup.deliveryFee.base) : '');
  const [feeKm, setFeeKm] = useState(setup.deliveryFee.includedKm);
  const [feePerKm, setFeePerKm] = useState(setup.deliveryFee.perKm ? rupeesText(setup.deliveryFee.perKm) : '');
  const [minOrder, setMinOrder] = useState(setup.minOrder ? rupeesText(setup.minOrder) : '');
  const [lowAt, setLowAt] = useState(String(setup.lowStockAt ?? 5));
  const [returns, setReturns] = useState(setup.returns);
  const [notes, setNotes] = useState(setup.notes ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const base = paiseOf(feeBase) ?? 0;
  const perKm = paiseOf(feePerKm) ?? 0;
  const fee = { base, includedKm: perKm ? feeKm : 0, perKm };

  const save = async () => {
    setFailure(null);
    if (!delivery && !pickup) return (setProblem('Offer delivery, pickup or both.'), Feedback.error());
    if (base > feeMax.base || perKm > feeMax.perKm) {
      return (setProblem(`Ruxstar allows a delivery charge of up to ₹${rupeesText(feeMax.base)}, plus ₹${rupeesText(feeMax.perKm)} a km.`), Feedback.error());
    }
    const timesProblem = times ? deliveryTimesProblem(times, delivery, maxSlots) : null;
    if (timesProblem) return (setProblem(timesProblem), Feedback.error());
    setProblem(null);
    setSaving(true);
    const body: StoreSetup = {
      delivery,
      ownDelivery: own,
      pickup,
      radiusKm: anywhere ? null : radius,
      deliveryFee: fee,
      minOrder: paiseOf(minOrder) ?? 0,
      returns,
      notes: notes.trim() || null,
      ...(Number(lowAt) >= 1 ? { lowStockAt: Math.min(Number(lowAt), 1000) } : {}),
    };
    try {
      if (times) await VendorGroceryService.saveSetup(token, businessId, { ...body, ...deliveryTimesBody(times) });
      else await VendorStoreService.saveSetup(token, businessId, body);
      Feedback.success();
      onSaved();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Text style={styles.section}>How customers get it</Text>
      <View style={styles.card}>
        <ToggleRow title="Delivery" subtitle="In your city, by your team, a Ruxstar partner or yourself" value={delivery} onValueChange={setDelivery} />
        <ToggleRow title={`Pickup from the ${place}`} subtitle="Customers collect it; no delivery fee" value={pickup} onValueChange={setPickup} />
      </View>

      {delivery ? (
        <>
          <Text style={styles.section}>Where you deliver</Text>
          <View style={styles.card}>
            <ToggleRow title="Anywhere in your city" subtitle="Turn off to deliver only nearby" value={anywhere} onValueChange={setAnywhere} />
          </View>
          <WhoDelivers own={own} onChange={setOwn} grocery={module === 'grocery'} />
          {!anywhere ? (
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.label}>Up to (km by road)</Text>
                <Text style={styles.hint}>{`Addresses further than ${radius} km can’t order delivery.`}</Text>
              </View>
              <Stepper value={radius} min={1} max={MAX_RADIUS_KM} onChange={setRadius} label="Delivery distance in km" />
            </View>
          ) : null}

          <Text style={styles.section}>Delivery charge</Text>
          <InputField
            label="Base charge (₹)"
            value={feeBase}
            onChangeText={(t) => setFeeBase(rupeeInput(t))}
            keyboardType="decimal-pad"
            placeholder="0"
            hint={`Up to ₹${rupeesText(feeMax.base)}. Leave both at 0 for free delivery.`}
          />
          <InputField
            label="Per km (₹, optional)"
            value={feePerKm}
            onChangeText={(t) => setFeePerKm(rupeeInput(t))}
            keyboardType="decimal-pad"
            placeholder="0"
            hint={`Up to ₹${rupeesText(feeMax.perKm)} a km, by road from your ${place}.`}
          />
          {perKm ? (
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.label}>Km in the base charge</Text>
                <Text style={styles.hint}>{feeKm === 0 ? `₹${rupeesText(perKm)} for every km` : `₹${rupeesText(perKm)} a km after the first ${feeKm} km`}</Text>
              </View>
              <Stepper value={feeKm} min={0} max={50} onChange={setFeeKm} label="Km the base charge covers" />
            </View>
          ) : null}
          <Text style={styles.hint}>{`Customers see: ${deliveryFeeText(fee)}.`}</Text>
          {times ? <DeliveryTimesFields draft={times} onChange={setTimes} maxSlots={maxSlots} /> : null}
        </>
      ) : null}

      <Text style={styles.section}>Orders</Text>
      <InputField
        label="Minimum order (₹, optional)"
        value={minOrder}
        onChangeText={(t) => setMinOrder(rupeeInput(t))}
        keyboardType="decimal-pad"
        placeholder="0"
        hint="Carts below this can't check out."
      />

      <Text style={styles.section}>Stock</Text>
      <InputField
        label="Warn me when this many are left"
        value={lowAt}
        onChangeText={(t) => setLowAt(t.replace(/\D/g, '').slice(0, 4))}
        keyboardType="number-pad"
        placeholder="5"
        hint="For each size or pack. Your dashboard lists what is running low."
      />

      <Text style={styles.section}>Returns</Text>
      <View style={styles.card}>
        <ToggleRow
          title={`Take returns within ${setup.returnDays} day${setup.returnDays === 1 ? '' : 's'}`}
          subtitle="Off shows “No returns” before customers pay"
          value={returns}
          onValueChange={setReturns}
        />
      </View>
      <Notice
        text={
          returns
            ? `Customers can ask within ${setup.returnDays} day${setup.returnDays === 1 ? '' : 's'} of delivery${times ? ', except for fresh items, which never come back' : ''}. If you sent the wrong item or it arrived damaged, you pay the trip back; otherwise the customer does.`
            : 'Customers are told “No returns” on every product and at checkout.'
        }
      />

      <InputField
        label="Notes for customers (optional)"
        value={notes}
        onChangeText={setNotes}
        placeholder={times ? 'Store hours, substitutions, packing…' : 'Shop hours, pickup timings, alterations…'}
        multiline
        maxLength={NOTES_MAX}
        showCount
      />

      {problem ? <Text style={styles.problem}>{problem}</Text> : null}
      {failure ? <ErrorBanner message={failure} onRetry={save} /> : null}
      <PrimaryButton label="Save" loading={saving} onPress={save} />
    </>
  );
}

/**
 * A local shop's or grocery store's setup: delivery or pickup, how far it delivers and the charge, the minimum order,
 * returns and notes; a grocery store also sets ASAP, how early slots close, and its week of delivery slots.
 */
export function StoreSetupScreen({ module = 'shop' }: { module?: StoreModule }) {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const setup = useAsyncResource<Setup>(() => (module === 'grocery' ? VendorGroceryService.setup(token, id) : VendorStoreService.setup(token, id)), `${module}|${id}`);
  const catalog = useBusinessCatalog();
  const { maxSlots } = useGroceryRules(module === 'grocery');
  const retry = () => {
    if (setup.error) setup.reload();
    if (catalog.error) catalog.reload();
  };

  return (
    <ScreenContainer title={module === 'grocery' ? 'Delivery, slots & returns' : 'Delivery & returns'}>
      <AsyncBoundary loading={setup.loading || catalog.loading} error={setup.error ?? catalog.error} hasData={!!setup.data && !!catalog.data} onRetry={retry} skeletonRows={8}>
        {setup.data && catalog.data ? (
          <Form businessId={id} setup={setup.data} feeMax={catalog.data.limits.deliveryFee} maxSlots={maxSlots} module={module} onSaved={() => router.back()} />
        ) : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  section: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.three },
  card: { borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, paddingHorizontal: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1, gap: 2 },
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  hint: { ...Typography.caption, color: Brand.textMuted },
  problem: { ...Typography.caption, color: Brand.error },
});
