import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { ListRow } from '@/components/ui/ListRow';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { contactSupport, STATUS, supportRoutes } from '@/features/support/lib/support';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { SupportService } from '@/services/support-service';
import type { Business } from '@/types/business';

/** Get help about the business you're looking at, and follow the requests still open. Same as the website. */
export function HelpCard({ business }: { business?: Business }) {
  const router = useRouter();
  const token = useAuthToken();
  const tickets = useAsyncResource(() => SupportService.list(token));
  useRefetchOnFocus(tickets.reload);
  const open = (tickets.data?.items ?? []).filter((t) => t.status === 'open' || t.status === 'waiting').slice(0, 3);
  return (
    <View style={styles.block}>
      <Text style={styles.section}>Help</Text>
      <View style={styles.list}>
        <ListRow
          icon="chatbubble-ellipses-outline"
          title="Message support"
          subtitle={business ? `About ${business.name}` : 'About any of your businesses'}
          onPress={() => router.push(contactSupport('business', business && { type: 'business', id: business.id, label: business.name }))}
        />
        {open.map((t) => (
          <ListRow
            key={t.id}
            icon="chatbubble-outline"
            title={t.subject}
            subtitle={t.number}
            right={<Badge label={STATUS[t.status].label} tone={STATUS[t.status].tone} />}
            onPress={() => router.push(supportRoutes(false).ticket(t.id))}
          />
        ))}
      </View>
      {tickets.error && !tickets.data ? (
        <View style={styles.failed}>
          <Text style={styles.muted}>Could not load your requests.</Text>
          <TextLink label="Try again" onPress={tickets.reload} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
  section: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.two },
  list: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, paddingHorizontal: Spacing.three },
  failed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three },
  muted: { ...Typography.caption, color: Brand.textMuted },
});
