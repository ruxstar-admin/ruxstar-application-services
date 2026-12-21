import { StyleSheet, Text, View } from 'react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { InputField } from '@/components/ui/InputField';
import { Brand, Spacing, Typography } from '@/constants/theme';
import type { Gender } from '@/types/appointments';
import { GENDER, GENDERS } from '../lib/appointments';
import type { PatientDraft, PatientErrors } from '../lib/forms';

const WHO = [
  { key: 'self', label: 'For me' },
  { key: 'other', label: 'For someone else' },
] as const;
const REASON_MAX = 300;

/** Who a clinic appointment is for. Booking for yourself starts from your name; for someone else, from blank. */
export function PatientForm({ value, onChange, errors, myName }: { value: PatientDraft; onChange: (next: PatientDraft) => void; errors: PatientErrors; myName: string }) {
  const set = <K extends keyof PatientDraft>(key: K, v: PatientDraft[K]) => onChange({ ...value, [key]: v });
  return (
    <View style={styles.form}>
      <View style={styles.bleed}>
        <ChoiceChips
          options={WHO}
          value={value.forSelf ? 'self' : 'other'}
          onChange={(k) => onChange({ ...value, forSelf: k === 'self', name: k === 'self' ? myName : '' })}
        />
      </View>
      <InputField
        label={value.forSelf ? 'Your name' : 'Patient’s name'}
        value={value.name}
        onChangeText={(v) => set('name', v)}
        error={errors.name}
        maxLength={80}
        autoCapitalize="words"
        textContentType="name"
      />
      <InputField label="Age" value={value.age} onChangeText={(v) => set('age', v.replace(/\D/g, ''))} error={errors.age} keyboardType="number-pad" maxLength={3} />
      <Text style={styles.label}>Gender</Text>
      <View style={styles.bleed}>
        <ChoiceChips<Gender | ''> options={GENDERS.map((g) => ({ key: g, label: GENDER[g] }))} value={value.gender ?? ''} onChange={(g) => g && set('gender', g)} secondary />
      </View>
      {errors.gender ? <Text style={styles.error}>{errors.gender}</Text> : null}
      <InputField
        label="What it’s about (optional)"
        value={value.reason}
        onChangeText={(v) => set('reason', v)}
        multiline
        maxLength={REASON_MAX}
        showCount
        hint="Only the clinic sees this."
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.three },
  bleed: { marginHorizontal: -Spacing.three },
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  error: { ...Typography.caption, color: Brand.error },
});
