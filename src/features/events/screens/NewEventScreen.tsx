import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { runsEvents } from '@/features/communities/lib/roles';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { BusinessService } from '@/services/business-service';
import { CommunityService } from '@/services/community-service';

/** Where "Create event" goes: pick the business or community that puts it on. Same as the website. */
export function NewEventScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(async () => {
    // Someone who never opened a business has none to list, and that's fine.
    const [businesses, communities] = await Promise.all([BusinessService.list(token).catch(() => []), CommunityService.mine(token)]);
    return { businesses: businesses.filter((b) => b.module === 'events'), communities: communities.items.filter((c) => runsEvents(c.myRole)) };
  });
  const none = !data?.businesses.length && !data?.communities.length;
  return (
    <ScreenContainer title="Create an event">
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={3}>
        {data ? (
          <>
            {none ? null : (
              <>
                <Text style={styles.muted}>Who is putting it on?</Text>
                <View style={styles.list}>
                  {data.businesses.map((b) => (
                    <ListRow
                      key={b.id}
                      icon="storefront-outline"
                      title={b.name}
                      subtitle="Your events business"
                      onPress={() => router.push({ pathname: '/(vendor)/businesses/[id]/events/new', params: { id: b.id } })}
                    />
                  ))}
                  {data.communities.map((c) => (
                    <ListRow
                      key={c.id}
                      icon="people-outline"
                      title={c.name}
                      subtitle="A community you run"
                      onPress={() => router.push({ pathname: '/(customer)/community/[id]/events/new', params: { id: c.id } })}
                    />
                  ))}
                </View>
              </>
            )}
            <Text style={styles.title}>{none ? 'Events need a host' : 'Another host?'}</Text>
            <Text style={styles.muted}>Add an events business to sell tickets, or start a community to put on free events.</Text>
            <PrimaryButton label="Add an events business" onPress={() => router.push('/(vendor)/businesses/new')} />
            <PrimaryButton label="Start a community" variant="outline" onPress={() => router.push('/(customer)/community/new')} />
          </>
        ) : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  title: { ...Typography.heading, fontSize: 18, color: Brand.text, marginTop: Spacing.two },
  list: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface, paddingHorizontal: Spacing.three },
});
