import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { CertificateService } from '@/services/certificate-service';
import type { MyCertificate } from '@/types/certificate';
import { CertificateTile } from '../components/CertificateTile';

/** Certificates your colleges gave you, and which of them your public profile shows. */
export function MyCertificatesScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => CertificateService.mine(token, cursor));
  useRefetchOnFocus(list.refresh);
  const { setItems } = list;
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const show = async (c: MyCertificate, shown: boolean) => {
    setBusy(c.id);
    setFailure(null);
    setItems((prev) => prev.map((x) => (x.id === c.id ? { ...x, shown } : x)));
    try {
      const after = await CertificateService.setShown(token, c.id, shown);
      Feedback.success();
      setItems((prev) => prev.map((x) => (x.id === after.id ? after : x)));
    } catch (err) {
      Feedback.error();
      setItems((prev) => prev.map((x) => (x.id === c.id ? { ...x, shown: c.shown } : x)));
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="My certificates" onBack={() => router.back()} />
      </View>
      <FlatList
        data={list.items}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <CertificateTile
            certificate={item}
            onPress={() => router.push({ pathname: '/(customer)/certificate/[credentialId]', params: { credentialId: item.credentialId } })}
            footer={
              <ToggleRow
                icon={item.shown ? 'eye-outline' : 'eye-off-outline'}
                title="Show on my profile"
                subtitle={item.shown ? 'Anyone who opens your profile sees it' : 'Only you see it'}
                value={item.shown}
                onValueChange={(on) => (busy === item.id ? undefined : void show(item, on))}
              />
            }
          />
        )}
        ListHeaderComponent={
          <View style={styles.block}>
            <Text style={styles.lead}>Certificates from your colleges. New ones stay hidden until you show them; each has a credential ID anyone can check.</Text>
            {failure ? <ErrorBanner message={failure} /> : null}
          </View>
        }
        ListEmptyComponent={
          list.loading ? (
            <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
          ) : list.error ? (
            <EmptyState icon="cloud-offline-outline" title="Could not load your certificates" message={errorText(list.error)} actionLabel="Try again" onAction={list.retry} />
          ) : (
            <EmptyState icon="ribbon-outline" title="No certificates yet" message="When your college gives you one on Ruxstar, it shows up here." />
          )
        }
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={Brand.primarySoft} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  top: { paddingHorizontal: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three, flexGrow: 1 },
  block: { gap: Spacing.three },
  footer: { paddingVertical: Spacing.three },
  lead: { ...Typography.body, color: Brand.textMuted },
});
