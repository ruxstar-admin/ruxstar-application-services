import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { StarPicker, Stars } from '@/features/reviews/components/Stars';
import { STAR_WORDS } from '@/features/reviews/lib/review';
import { Feedback } from '@/lib/haptics';

type Rated = { deliveryRating?: { stars: number; text: string | null } | null; rateDeliveryUntil?: string | null };

/** On a delivered order: how the delivery itself went, apart from reviews. Changeable for 30 days. The same as the website's. */
export function RateDeliveryCard<T extends Rated>({ order, save, onSaved }: { order: T; save: (body: { stars: number; text: string | null }) => Promise<T>; onSaved: (next: T) => void }) {
  const given = order.deliveryRating ?? null;
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!given && !order.rateDeliveryUntil) return null;

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await save({ stars, text: text.trim() || null });
      Feedback.success();
      setStars(0);
      onSaved(next);
    } catch (err) {
      Feedback.error();
      setError(err instanceof Error ? err.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (given && !stars) {
    return (
      <View style={styles.card}>
        <Text style={styles.strong}>You rated the delivery</Text>
        <Stars value={given.stars} size={16} />
        {given.text ? <Text style={styles.muted}>{given.text}</Text> : null}
        {order.rateDeliveryUntil ? (
          <PrimaryButton
            label="Change"
            variant="outline"
            onPress={() => {
              setStars(given.stars);
              setText(given.text ?? '');
            }}
          />
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <Text style={styles.strong}>Rate the delivery</Text>
      <Text style={styles.muted}>How did it reach you? Only Ruxstar sees this. It isn’t a review of the shop.</Text>
      <StarPicker value={stars} onChange={setStars} disabled={busy} />
      {stars ? (
        <>
          <Text style={styles.muted}>{STAR_WORDS[stars]}</Text>
          <InputField label="Anything to add (optional)" value={text} onChangeText={setText} placeholder="On time, careful with the parcel, easy to reach" multiline maxLength={500} showCount />
          <PrimaryButton label="Send rating" loading={busy} onPress={() => void send()} />
          <PrimaryButton label="Not now" variant="outline" disabled={busy} onPress={() => setStars(0)} />
        </>
      ) : null}
      {error ? <ErrorBanner message={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.three, marginTop: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  strong: { ...Typography.bodyStrong, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
});
