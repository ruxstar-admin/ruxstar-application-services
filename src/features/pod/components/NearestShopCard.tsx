import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { locateMe } from '@/features/gym/lib/locate';
import { placeLine } from '@/features/pod/lib/shop';
import { useAuthToken } from '@/hooks/use-auth-token';
import { ShopService } from '@/services/shop-service';
import type { PodProduct } from '@/types/business';
import type { NearestShop } from '@/types/shop';

/** For a customer who doesn't mind which shop: Ruxstar finds the nearest open one that prints what they picked. Same as the website. */
export function NearestShopCard({ product }: { product: PodProduct | null }) {
  const router = useRouter();
  const token = useAuthToken();
  const [found, setFound] = useState<NearestShop | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const pick = async (wanted: PodProduct) => {
    setBusy(true);
    setProblem(null);
    try {
      const here = await locateMe();
      if ('problem' in here) return setProblem('Couldn’t get your location. Allow location for Ruxstar, or pick a shop below.');
      setFound(await ShopService.nearest(token, wanted, here.point));
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Could not look for a shop. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (found && product) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>{found.shop.name}</Text>
        <Text style={styles.muted}>{[placeLine(found.shop), `about ${found.km} km away`].filter(Boolean).join(' · ')}</Text>
        <PrimaryButton label="Order from this shop" onPress={() => router.push({ pathname: '/(customer)/pod/new/[shopId]', params: { shopId: found.shop.id, product } })} />
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Any shop is fine?</Text>
      <Text style={styles.muted}>
        {problem ??
          (found === null
            ? 'No open shop near you prints this right now. Pick a shop below.'
            : product
              ? 'Ruxstar can pick the nearest open shop for you.'
              : 'Choose what they print above, and Ruxstar can pick the nearest open shop for you.')}
      </Text>
      {product && found === undefined ? <PrimaryButton label="Let Ruxstar pick" variant="outline" loading={busy} onPress={() => pick(product)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surfaceAlt },
  title: { ...Typography.bodyStrong, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
});
