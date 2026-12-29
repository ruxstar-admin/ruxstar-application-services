import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { automaticNote, automaticText, NO_PARCEL, PARCEL_ASK, parcelOf, parcelProblem, SELF_STAFF, sendingText, WHO_DELIVERS, type ParcelText } from '@/features/pod/lib/sending';
import type { Parcel, Sending } from '@/types/order';

/** Self staff or Automatic, in a shop's delivery settings. Same as the website. */
export function WhoDelivers({ own, onChange, grocery = false }: { own: boolean; onChange: (own: boolean) => void; grocery?: boolean }) {
  const automatic = automaticText(grocery);
  return (
    <View style={styles.group}>
      <Text style={styles.strong}>{WHO_DELIVERS}</Text>
      <SegmentedTabs
        value={own ? 'own' : 'automatic'}
        onChange={(key) => onChange(key === 'own')}
        options={[
          { key: 'own', label: SELF_STAFF.title },
          { key: 'automatic', label: automatic.title },
        ]}
      />
      <Text style={styles.muted}>{own ? SELF_STAFF.line : automatic.line}</Text>
      {!own ? <Text style={styles.muted}>{automaticNote(grocery)}</Text> : null}
    </View>
  );
}

interface ParcelSheetProps {
  visible: boolean;
  busy: boolean;
  submit: string;
  /** Going on without the weight and size; no courier can be booked then. */
  skip?: { label: string; onSkip: () => void };
  failure?: string | null;
  onSubmit: (parcel: Parcel) => void;
  onClose: () => void;
}

/** The packed parcel's weight and size, for a courier's price. */
export function ParcelSheet({ visible, busy, submit, skip, failure, onSubmit, onClose }: ParcelSheetProps) {
  const [text, setText] = useState<ParcelText>(NO_PARCEL);
  const [problem, setProblem] = useState<string | null>(null);
  const field = (key: keyof ParcelText, label: string) => (
    <InputField
      label={label}
      keyboardType="number-pad"
      maxLength={5}
      value={text[key]}
      onChangeText={(value) => {
        setText((t) => ({ ...t, [key]: value.replace(/\D/g, '') }));
        setProblem(null);
      }}
    />
  );
  const send = () => {
    const wrong = parcelProblem(text);
    if (wrong) setProblem(wrong);
    else onSubmit(parcelOf(text));
  };
  const wrong = problem ?? failure;
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Parcel weight and size">
      <Text style={styles.muted}>{PARCEL_ASK}</Text>
      {field('grams', 'Weight (grams)')}
      {field('length', 'Length (cm)')}
      {field('breadth', 'Width (cm)')}
      {field('height', 'Height (cm)')}
      {wrong ? <ErrorBanner message={wrong} /> : null}
      <PrimaryButton label={submit} loading={busy} onPress={send} />
      {skip ? <PrimaryButton label={skip.label} variant="outline" disabled={busy} onPress={skip.onSkip} /> : null}
    </BottomSheet>
  );
}

/** How automatic delivery is getting on, with the courier's label to print. Same as the website. */
export function SendingCard({ sending }: { sending: Sending }) {
  const { title, line } = sendingText(sending);
  const label = sending.courier?.canCancel ? sending.courier.labelUrl : null;
  return (
    <View style={styles.card}>
      <Text style={styles.strong}>{title}</Text>
      <Text style={styles.muted}>{line}</Text>
      {label ? <TextLink label="Print the label" onPress={() => void Linking.openURL(label)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  strong: { ...Typography.bodyStrong, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
});
