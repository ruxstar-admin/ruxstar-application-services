import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { InputField } from '@/components/ui/InputField';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { SocialService } from '@/services/social-service';
import type { Offer, OfferAction } from '@/types/social';
import { OFFER_ACTION, offerPrice } from '../lib/offer';
import { OfferSummary } from './OfferLine';

export interface PickedTag {
  offer: Offer;
  action: OfferAction;
}

/** Tags one thing the business sells now, with the one button its post shows, and previews both. */
export function TagPicker({ businessId, business, value, onChange }: { businessId: string; business?: string; value: PickedTag | null; onChange: (tag: PickedTag | null) => void }) {
  const token = useAuthToken();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const wait = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(wait);
  }, [text]);
  const offers = useAsyncResource(() => (open ? SocialService.offers(token, businessId, q) : Promise.resolve([])), `${open}:${q}`);

  if (value) {
    return (
      <View style={styles.box}>
        <View style={styles.item}>
          <OfferSummary offer={value.offer} note={[business, value.offer.available ? 'Available now' : null].filter(Boolean).join(' · ')} />
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${value.offer.title}`} hitSlop={12} onPress={() => onChange(null)}>
            <Ionicons name="close" size={20} color={Brand.textMuted} />
          </Pressable>
        </View>
        <Text style={styles.note}>Button on the post</Text>
        <ChoiceChips options={value.offer.actions.map((a) => ({ key: a, label: OFFER_ACTION[a] }))} value={value.action} onChange={(action) => onChange({ offer: value.offer, action })} secondary />
      </View>
    );
  }

  const items = offers.data ?? [];
  return (
    <View style={styles.box}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.toggle} onPress={() => setOpen(!open)}>
        <Text style={styles.title}>Tag a product or service (optional)</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={Brand.textMuted} />
      </Pressable>
      {open ? (
        <>
          <InputField value={text} maxLength={60} placeholder="Search what you sell" accessibilityLabel="Search what you sell" onChangeText={setText} />
          {offers.error ? <Text style={styles.note}>Could not load what you sell. Close this and open it again.</Text> : null}
          {!offers.loading && !offers.error && !items.length ? <Text style={styles.note}>{q ? 'Nothing matches.' : 'This business has nothing on sale yet.'}</Text> : null}
          {items.map((offer) => (
            <Pressable
              key={offer.id}
              accessibilityRole="button"
              style={styles.choice}
              onPress={() => {
                Feedback.select();
                onChange({ offer, action: offer.actions[0]! });
              }}
            >
              <Text style={[styles.title, styles.grow]} numberOfLines={2}>
                {offer.title}
              </Text>
              <Text style={styles.note}>{[offerPrice(offer), offer.available ? null : offer.whyNot].filter(Boolean).join(' · ')}</Text>
            </Pressable>
          ))}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.md, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  title: { ...Typography.bodyStrong, color: Brand.text },
  grow: { flex: 1 },
  note: { ...Typography.caption, color: Brand.textMuted },
  choice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48 },
});
