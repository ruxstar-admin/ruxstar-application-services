import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { InstitutionService } from '@/services/institution-service';
import { PersonRow } from '../components/PersonRow';
import { dayText, REP_STATUS, repAccess } from '../lib/institution';

/** Everyone who represents the institution or is waiting for Ruxstar to check them, oldest first. */
export function RepresentativesScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useAsyncResource(async () => {
    const [institution, reps] = await Promise.all([InstitutionService.get(token, id), InstitutionService.representatives(token, id)]);
    return { institution, reps: reps.items };
  }, id);
  useRefetchOnFocus(reload);
  const canAdd = data ? repAccess(data.institution).act : false;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Representatives" onBack={() => router.back()} />
      </View>
      <AsyncBoundary loading={loading && !data} error={error} hasData={!!data} onRetry={reload}>
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={Brand.primarySoft} />}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.small}>Verified representatives run the page, its clubs and its students. Ruxstar checks each one first.</Text>
          {data?.reps.map((r) => (
            <PersonRow
              key={r.id}
              person={r.user}
              lines={[
                r.officialEmail ? `${r.designation} · ${r.officialEmail}` : r.designation,
                `Added ${dayText(r.createdAt)}`,
                r.reason ? `Ruxstar: ${r.reason}` : null,
              ]}
              right={<Badge label={REP_STATUS[r.status].label} tone={REP_STATUS[r.status].tone} />}
            />
          ))}
          {canAdd ? (
            <PrimaryButton
              label="Add a representative"
              variant="outline"
              onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/add-representative', params: { id } })}
            />
          ) : null}
        </ScrollView>
      </AsyncBoundary>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three },
  small: { ...Typography.caption, color: Brand.textMuted },
});
