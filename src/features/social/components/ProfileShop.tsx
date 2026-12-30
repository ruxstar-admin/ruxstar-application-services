import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { ProductTile } from '@/features/store/components/ProductTile';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { SocialService } from '@/services/social-service';
import type { PostBusiness } from '@/types/social';
import { listingOf } from '../lib/listing';
import { OFFER_ACTION, offerHref, offerPrice } from '../lib/offer';

function Items({ business }: { business: PostBusiness }) {
  const router = useRouter();
  const token = useAuthToken();
  const { width } = useWindowDimensions();
  const tile = Math.floor((width - Spacing.three * 2 - Spacing.two) / 2);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const wait = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(wait);
  }, [text]);
  const offers = useAsyncResource(() => SocialService.offers(token, business.id, q), q);
  const items = offers.data ?? [];
  const page = listingOf(business);
  return (
    <>
      <InputField value={text} maxLength={60} placeholder={`Search ${business.name}`} accessibilityLabel={`Search ${business.name}`} onChangeText={setText} />
      {page ? <TextLink label="Visit shop" onPress={() => router.push(page.href)} /> : null}
      {offers.error && !offers.data ? (
        <ErrorBanner message={`Could not load what ${business.name} sells.`} onRetry={offers.reload} />
      ) : offers.data && !items.length ? (
        <Text style={styles.note}>{q ? 'Nothing matches.' : 'Nothing on sale right now.'}</Text>
      ) : (
        <View style={styles.grid}>
          {items.map((o) =>
            o.product ? (
              <ProductTile key={o.id} product={o.product} width={tile} onPress={() => router.push(offerHref(business.module, o))} />
            ) : (
              <Pressable key={o.id} accessibilityRole="link" accessibilityLabel={`Open ${o.title}`} style={[styles.item, { width: tile }]} onPress={() => router.push(offerHref(business.module, o, o.actions[0]))}>
                <View style={[styles.photo, { height: tile }]}>
                  {o.photo ? <Image source={{ uri: o.photo.url }} style={styles.fill} contentFit="cover" transition={120} /> : <Ionicons name="bag-outline" size={32} color={Brand.textMuted} />}
                </View>
                <Text style={styles.title} numberOfLines={2}>
                  {o.title}
                </Text>
                {offerPrice(o) ? <Text style={styles.price}>{offerPrice(o)}</Text> : null}
                <Text style={styles.note}>{o.available ? OFFER_ACTION[o.actions[0]!] : o.whyNot}</Text>
              </Pressable>
            ),
          )}
        </View>
      )}
    </>
  );
}

/** What someone's open businesses sell, one business at a time, above their business posts. Organisers' events stay on their own page. */
export function ProfileShop({ owner }: { owner: string }) {
  const token = useAuthToken();
  const shops = useAsyncResource(() => SocialService.businessesOf(token, owner), owner);
  const [picked, setPicked] = useState<string | null>(null);
  const list = (shops.data ?? []).filter((b) => b.module !== 'events');
  const at = list.find((b) => b.id === picked) ?? list[0];
  if (!at) return null;
  return (
    <View style={styles.wrap}>
      {list.length > 1 ? (
        <View style={styles.chips}>
          <ChoiceChips options={list.map((b) => ({ key: b.id, label: b.name }))} value={at.id} onChange={setPicked} secondary />
        </View>
      ) : (
        <Text style={styles.title}>{at.name}</Text>
      )}
      <Items key={at.id} business={at} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three, paddingBottom: Spacing.three },
  chips: { marginHorizontal: -Spacing.three },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  item: { gap: 2, paddingBottom: Spacing.two },
  photo: { width: '100%', borderRadius: Radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.surfaceAlt },
  fill: { width: '100%', height: '100%' },
  title: { ...Typography.bodyStrong, color: Brand.text },
  price: { ...Typography.caption, color: Brand.text },
  note: { ...Typography.caption, color: Brand.textMuted },
});
