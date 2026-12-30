import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { VendorTabScreen } from '@/features/vendor/components/VendorTabScreen';
import { ProfilePosts } from '@/features/social/components/ProfilePosts';
import { useFeedStore } from '@/features/social/stores/feed-store';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Spacing } from '@/constants/theme';
import { BusinessService } from '@/services/business-service';
import { ProfileService } from '@/services/profile-service';

const ALL = 'all';

/** The vendor's business posts (their profile's Business tab), each with its business and time, and Post as business. */
export function VendorPostsScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const me = useAsyncResource(() => ProfileService.getMe(token));
  const version = useFeedStore((s) => s.version);
  const businesses = useAsyncResource(() => BusinessService.list(token));
  const list = businesses.data ?? [];
  const [from, setFrom] = useState(ALL);
  const create = () => router.push({ pathname: '/(customer)/create-post', params: { kind: 'business' } });

  return (
    <VendorTabScreen title="Posts" onRefresh={me.reload}>
      <PrimaryButton label="Post as business" onPress={create} />
      {list.length > 1 ? (
        <View style={styles.chips}>
          <ChoiceChips options={[{ key: ALL, label: 'All businesses' }, ...list.map((b) => ({ key: b.id, label: b.name }))]} value={from} onChange={setFrom} secondary />
        </View>
      ) : null}
      <AsyncBoundary loading={me.loading} error={me.error} hasData={!!me.data} onRetry={me.reload} skeletonRows={3}>
        {me.data ? (
          <ProfilePosts
            key={`business-${version}-${from}`}
            owner={me.data.id}
            kind="business"
            business={from === ALL ? undefined : from}
            labelled
            empty={{ icon: 'megaphone-outline', title: from === ALL ? 'No business posts yet' : 'No posts from this business yet', message: 'Offers and updates you post show on your Business tab and in the feed.' }}
          />
        ) : null}
      </AsyncBoundary>
    </VendorTabScreen>
  );
}

const styles = StyleSheet.create({ chips: { marginHorizontal: -Spacing.three } });
