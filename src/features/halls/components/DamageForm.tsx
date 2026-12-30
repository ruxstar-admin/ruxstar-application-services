import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { paiseOf } from '@/features/events/lib/events';
import { money } from '@/features/vendor/lib/pod';

/** The venue asking to keep part of the deposit for damage. Ruxstar decides. */
export function DamageForm({ most, loading, failure, onSend }: { most: number; loading: boolean; failure: string | null; onSend: (body: { amount: number; reason: string }) => void }) {
  const [open, setOpen] = useState(false);
  const [rupees, setRupees] = useState('');
  const [reason, setReason] = useState('');
  const amount = paiseOf(rupees);
  const fits = amount !== null && amount >= 100 && amount <= most;
  const why = reason.trim();

  if (!open) return <TextLink label="Report damage" onPress={() => setOpen(true)} />;
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Report damage</Text>
      <Text style={styles.text}>{`Ask to keep up to ${money(most)} of the deposit. Ruxstar checks it and decides. The customer sees what you write.`}</Text>
      <InputField label="Amount to keep (₹)" value={rupees} onChangeText={setRupees} keyboardType="decimal-pad" maxLength={9} error={rupees && !fits ? `From ₹1 to ${money(most)}` : undefined} />
      <InputField label="What was damaged" value={reason} onChangeText={setReason} multiline maxLength={500} showCount placeholder="Like “Two stage lights were broken”" hint="At least 10 letters" />
      {failure ? <ErrorBanner message={failure} /> : null}
      <PrimaryButton label="Send to Ruxstar" loading={loading} disabled={!fits || why.length < 10} onPress={() => fits && onSend({ amount, reason: why })} />
      <TextLink muted label="Not now" onPress={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border },
  title: { ...Typography.bodyStrong, color: Brand.text },
  text: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
});
