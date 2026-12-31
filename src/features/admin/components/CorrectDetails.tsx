import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { cityNames } from '@/features/coupons/lib/coupons';
import { BusinessProfileFields } from '@/features/vendor/components/BusinessProfileFields';
import { profileOf, type ProfileErrors, type ProfileValues } from '@/features/vendor/lib/business-form';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { AdminService } from '@/services/admin-service';
import type { BusinessCase, BusinessChange } from '@/types/admin';
import type { Business, BusinessCatalog } from '@/types/business';
import { useCan } from '../access';
import { correctionErrors, correctionOf } from '../lib/correct-business';
import { ReasonSheet, consoleStyles, errorText } from './parts';
import { useSecondPerson } from './SecondPerson';

/** Corrects a business's phone, address or service area. An admin's saves with a reason the vendor reads; staff ask a second person. Same as the website. */
export function CorrectDetails({ business, catalog, onSaved }: { business: Business; catalog: BusinessCatalog; onSaved: (next: BusinessCase) => void }) {
  const token = useAuthToken();
  const canManage = useCan('businesses.manage');
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<ProfileValues>(() => profileOf(business));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [serveAll, setServeAll] = useState(business.pod?.serveAll ?? false);
  const [cities, setCities] = useState(cityNames(business.pod?.cities ?? []));
  const [change, setChange] = useState<BusinessChange | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(new IdempotentAttempt());
  const second = useSecondPerson(() => setOpen(false));
  if (!canManage || business.suspension) return null;

  const start = () => {
    setValues(profileOf(business));
    setErrors({});
    setServeAll(business.pod?.serveAll ?? false);
    setCities(cityNames(business.pod?.cities ?? []));
    setError(null);
    setOpen(true);
  };

  const next = () => {
    const found = correctionErrors(values);
    setErrors(found);
    setError(null);
    if (Object.keys(found).length) return Feedback.error();
    const made = correctionOf(business, values, serveAll, cities);
    if (!Object.keys(made).length) return setError('Nothing has changed.');
    setChange(made);
  };

  const save = async (reason: string) => {
    if (!change) return;
    setBusy(true);
    try {
      const after = await AdminService.correctBusiness(token, business.id, change, reason, key.current.keyFor(JSON.stringify([change, reason])));
      key.current.settle();
      Feedback.success();
      setOpen(false);
      onSaved(after);
    } catch (err) {
      key.current.settle(err);
      if (!second.needed(err, { kind: 'business', target: business.id, change }, reason)) {
        Feedback.error();
        setError(errorText(err));
      }
    } finally {
      setChange(null);
      setBusy(false);
    }
  };

  return (
    <View style={styles.box}>
      {open ? (
        <>
          <Text style={styles.title}>Correct details</Text>
          <Text style={consoleStyles.muted}>Phone, address and service area only. Prices stay with the vendor. Orders already placed keep the old details.</Text>
          <BusinessProfileFields
            contactOnly
            values={values}
            errors={errors}
            onChange={(patch) => {
              setValues((v) => ({ ...v, ...patch }));
              setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
            }}
            states={catalog.states}
            onProblem={(found) => setErrors((e) => ({ ...e, ...found }))}
          />
          {business.pod ? (
            <>
              <ToggleRow title="Serves every city" value={serveAll} onValueChange={setServeAll} />
              {serveAll ? null : <InputField label="Cities it serves" value={cities} onChangeText={setCities} autoCapitalize="words" hint="Put commas between them." />}
            </>
          ) : null}
          {error ? <ErrorBanner message={error} /> : null}
          <PrimaryButton label="Continue" onPress={next} loading={busy} />
          <PrimaryButton label="Cancel" variant="outline" onPress={() => setOpen(false)} disabled={busy} />
        </>
      ) : (
        <PrimaryButton label="Correct details" variant="outline" onPress={start} />
      )}
      {second.panel}
      <ReasonSheet
        visible={change !== null}
        title="Save these details?"
        prompt="Why is it changing? The vendor will read this."
        placeholder="For example: you called us to say the shop has moved."
        confirmLabel="Save"
        loading={busy}
        onConfirm={save}
        onCancel={() => setChange(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two, marginTop: Spacing.two },
  title: { ...Typography.bodyStrong, color: Brand.text },
});
