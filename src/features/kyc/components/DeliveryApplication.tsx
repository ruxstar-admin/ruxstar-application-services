import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/components/ui/Badge';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { formatDateTime } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { KycService } from '@/services/kyc-service';
import type { DeliveryCase } from '@/types/kyc';
import { applicationSteps, AREA_TITLE, areaNo, areaWaiting, areaYes, isPincode } from '../lib/delivery-application';

/** The application's number, when it was sent, and how far along it is. */
export function Progress({ c }: { c: DeliveryCase }) {
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text style={styles.title}>Your application</Text>
        {c.reference ? <Badge label={c.reference} tone="neutral" /> : null}
      </View>
      {c.submittedAt ? <Text style={styles.muted}>{`Sent ${formatDateTime(c.submittedAt)}`}</Text> : null}
      {applicationSteps(c).map((s) => (
        <View key={s.label} style={[styles.step, s.state === 'todo' && styles.todo]}>
          <Ionicons name={s.state === 'done' ? 'checkmark-circle' : 'time-outline'} size={18} color={s.state === 'done' ? Brand.success : Brand.textMuted} />
          <Text style={styles.label}>{s.label}</Text>
          <Text style={[styles.muted, styles.stepNote]}>{s.note}</Text>
        </View>
      ))}
    </View>
  );
}

export function AreaCheck({ waitingFor, messageOf }: { waitingFor: string | null; messageOf: (err: unknown) => string }) {
  const token = useAuthToken();
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [answer, setAnswer] = useState<{ city: string; pincode: string; covered: boolean } | null>(null);
  const [waiting, setWaiting] = useState(waitingFor);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const ask = async (place: { city: string; pincode: string }, updates: boolean) => {
    setBusy(true);
    setFailure(null);
    try {
      const res = await KycService.checkArea(token, { ...place, ...(updates ? { updates } : {}) });
      Feedback.success();
      setAnswer({ ...place, covered: res.covered });
      if (res.updates) setWaiting(place.city);
    } catch (err) {
      Feedback.error();
      setFailure(messageOf(err));
    } finally {
      setBusy(false);
    }
  };
  const ready = city.trim().length >= 2 && isPincode(pincode);

  return (
    <View style={styles.section}>
      <Text style={styles.title}>{AREA_TITLE}</Text>
      <InputField label="City" value={city} onChangeText={(v) => setCity(v.slice(0, 60))} />
      <InputField label="PIN code" value={pincode} onChangeText={(v) => setPincode(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" />
      <PrimaryButton label="Check" variant="outline" loading={busy} disabled={!ready} onPress={() => void ask({ city: city.trim(), pincode }, false)} />
      {answer ? <Text style={styles.label}>{answer.covered ? areaYes(answer.city) : areaNo(answer.city)}</Text> : null}
      {answer && !answer.covered && waiting !== answer.city ? (
        <PrimaryButton label="Tell me when you start" variant="outline" loading={busy} onPress={() => void ask({ city: answer.city, pincode: answer.pincode }, true)} />
      ) : null}
      {waiting && !(answer?.covered && answer.city === waiting) ? <Text style={styles.muted}>{areaWaiting(waiting)}</Text> : null}
      {failure ? <ErrorBanner message={failure} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, marginBottom: Spacing.three },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  title: { ...Typography.bodyStrong, fontSize: 18, color: Brand.text, flexGrow: 1 },
  step: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  todo: { opacity: 0.6 },
  label: { ...Typography.body, fontSize: 14, color: Brand.text, flexShrink: 1 },
  stepNote: { flex: 1, textAlign: 'right' },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
});
