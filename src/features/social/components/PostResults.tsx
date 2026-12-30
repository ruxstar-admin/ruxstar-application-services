import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { money } from '@/features/vendor/lib/pod';
import { useAuthToken } from '@/hooks/use-auth-token';
import { SocialService } from '@/services/social-service';
import type { PostStats } from '@/types/social';

/** What the vendor's own post led to, loaded when they ask. */
export function PostResults({ postId }: { postId: string }) {
  const token = useAuthToken();
  const [stats, setStats] = useState<PostStats | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setStats(await SocialService.stats(token, postId));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  if (!stats) {
    return (
      <View style={styles.wrap}>
        <PrimaryButton label="See results" variant="outline" loading={busy} onPress={load} />
        {failed ? <Text style={styles.note}>Could not load the results. Try again.</Text> : null}
      </View>
    );
  }
  const facts = [
    ['People who saw it', String(stats.views)],
    ['Item opened', String(stats.productClicks)],
    ['Shop visits', String(stats.shopVisits)],
    ['Orders', String(stats.orders)],
    ['Opened, then bought', stats.conversion === null ? '–' : `${stats.conversion}%`],
    ['You earned', money(stats.earned)],
  ];
  return (
    <View style={styles.wrap}>
      <View style={styles.facts}>
        {facts.map(([label, value]) => (
          <View key={label} style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
            <Text style={styles.note}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.note}>
        Orders are counted when someone buys from this business within 7 days of opening it from this post. Each counts for the last post they opened. Full refunds aren’t counted, and the
        amount is your share after refunds.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.three },
  fact: { width: '50%', paddingRight: Spacing.two },
  note: { ...Typography.caption, color: Brand.textMuted },
  value: { ...Typography.bodyStrong, fontSize: 18, color: Brand.text },
});
