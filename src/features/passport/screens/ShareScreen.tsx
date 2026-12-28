import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { DetailLine } from '@/components/ui/DetailLine';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { PassportService } from '@/services/passport-service';
import { PassportShareService } from '@/services/passport-share-service';
import { AccessList } from '../components/AccessList';
import { useRevokeShare } from '../hooks/use-revoke-share';
import { isLive, momentText, SHARE_STATUS, shareTitle } from '../lib/share';

/** One of your temporary links: what it shares, until when, who opened it, and revoking it. */
export function ShareScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload, setData } = useAsyncResource(async () => {
    const [share, passport] = await Promise.all([PassportShareService.one(token, id), PassportService.overview(token)]);
    const titles = new Map([...passport.verifiedRecords, ...Object.values(passport.sections).flat()].map((x) => [x.id, x.title]));
    return { share, titles };
  }, id);
  useRefetchOnFocus(reload);
  const { ask, sheet } = useRevokeShare((share) => setData((prev) => ({ share, titles: prev?.titles ?? new Map() })));

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="Shared link" onBack={() => router.back()} />
      </View>
      {data ? (
        <AccessList
          shareId={id}
          nameOf={(itemId) => data.titles.get(itemId)}
          header={
            <View style={styles.block}>
              <View style={styles.head}>
                <Text style={styles.title}>{shareTitle(data.share)}</Text>
                <Badge label={SHARE_STATUS[data.share.status].label} tone={SHARE_STATUS[data.share.status].tone} />
              </View>
              <DetailLine label="Starts" value={momentText(data.share.startsAt)} />
              <DetailLine label="Ends" value={momentText(data.share.endsAt)} />
              {data.share.revokedAt ? <DetailLine label="Revoked" value={momentText(data.share.revokedAt)} /> : null}
              <DetailLine label="Files" value={data.share.allowDownload ? 'Can be downloaded' : 'View only'} />
              <DetailLine label="Shares" value={[...data.share.recordIds, ...data.share.entryIds].map((x) => data.titles.get(x) ?? 'A deleted entry').join('\n')} />
              {isLive(data.share) ? (
                <>
                  <Text style={styles.small}>Its QR code and link were shown once, when you made it. If you lost them, revoke this and make a new one.</Text>
                  <PrimaryButton label="Revoke access" variant="outline" onPress={() => ask(data.share)} />
                </>
              ) : null}
              <Section title="Access history" />
            </View>
          }
        />
      ) : (
        <View style={styles.top}>
          <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload}>
            {null}
          </AsyncBoundary>
        </View>
      )}
      <ConfirmSheet {...sheet} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  top: { paddingHorizontal: Spacing.three },
  block: { gap: Spacing.three },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  title: { ...Typography.heading, color: Brand.text, flex: 1 },
  small: { ...Typography.caption, color: Brand.textMuted },
});
