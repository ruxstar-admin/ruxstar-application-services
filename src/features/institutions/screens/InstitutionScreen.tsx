import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Fact, Facts, Notice, Section } from '@/features/coaching/components/Parts';
import { CommunityRow } from '@/features/communities/components/CommunityRow';
import { errorText } from '@/features/events/lib/messages';
import { ShopCover } from '@/features/pod/components/ShopCover';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { openLink } from '@/lib/open-link';
import { InstitutionService } from '@/services/institution-service';
import type { Community } from '@/types/community';
import type { Institution } from '@/types/institution';
import { InstitutionLogo } from '../components/InstitutionRow';
import { ManageSection } from '../components/ManageSection';
import { OpenRequest } from '../components/OpenRequest';
import { EXIT_WARNING } from '../lib/enrolment';
import { cardLine, countLabel, INSTITUTION_STATUS, repAccess, statusNotice, turnedDownText } from '../lib/institution';

const COVER_WIDTH = 720;

/** Joining, your request, or your link, for someone who doesn't run the page. */
function StudentPlace({ institution, busy, onLeave, onTakeBack }: { institution: Institution; busy: boolean; onLeave: () => void; onTakeBack: () => void }) {
  const router = useRouter();
  const { student, representative } = institution.me;
  if (student === 'active') {
    return (
      <View style={styles.place}>
        <Notice tone="success" text="You are its linked student. You can join its clubs." />
        <TextLink muted label="Leave this institution" onPress={onLeave} />
      </View>
    );
  }
  if (student === 'requested') {
    return (
      <View style={styles.place}>
        <OpenRequest institutionId={institution.id} />
        {busy ? <ActivityIndicator color={Brand.primarySoft} /> : <TextLink muted label="Take back my request" onPress={onTakeBack} />}
      </View>
    );
  }
  if (institution.status !== 'verified' || representative === 'verified') return null;
  const rejection = institution.me.studentRejection;
  return (
    <View style={styles.place}>
      {rejection ? <Notice tone="warning" text={turnedDownText(rejection.reason, rejection.at)} /> : null}
      <PrimaryButton label={rejection ? 'Ask again' : 'Ask to join as a student'} onPress={() => router.push({ pathname: '/(customer)/institution/join/[id]', params: { id: institution.id } })} />
      <Text style={styles.small}>Its representatives check who you are. Then you can join its clubs.</Text>
    </View>
  );
}

/**
 * An institution's page while Ruxstar checks it or after a turn-down: about it, your proof and its page for whoever asked.
 * Once verified it lives as its college community, which this opens instead.
 */
export function InstitutionScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: institution, loading, error, reload } = useAsyncResource(() => InstitutionService.get(token, id), id);
  const communityId = institution?.communityId ?? null;
  useEffect(() => {
    if (communityId) router.replace({ pathname: '/(customer)/community/[id]', params: { id: communityId } });
  }, [communityId, router]);
  const clubs = usePaginated((cursor) => InstitutionService.clubs(token, id, cursor));
  useRefetchOnFocus(() => {
    reload();
    clubs.refresh();
  });

  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const leave = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey('institution-leave', { id }, (idempotencyKey) => InstitutionService.leave(token, id, { idempotencyKey }));
      Feedback.success();
      setLeaving(false);
      reload();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const openClub = (c: Community) => router.push({ pathname: '/(customer)/community/[id]', params: { id: c.id } });
  const access = institution ? repAccess(institution) : null;
  const notice = institution && access?.any ? statusNotice(institution) : null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title={institution?.name ?? 'Institution'} onBack={() => router.back()} />
      </View>
      <AsyncBoundary loading={(loading && !institution) || !!communityId} error={error} hasData={!!institution && !communityId} onRetry={reload} skeletonRows={5}>
        {institution && !communityId ? (
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={false}
                onRefresh={() => {
                  reload();
                  clubs.refresh();
                }}
                tintColor={Brand.primarySoft}
              />
            }
          >
            {institution.cover ? (
              <ShopCover photo={{ ...institution.cover, smaller: institution.cover.smaller ?? [] }} name={institution.name} width={COVER_WIDTH} style={styles.cover} />
            ) : null}
            <View style={styles.top}>
              <InstitutionLogo name={institution.name} logo={institution.logo} size={64} />
              <View style={styles.topText}>
                <Text style={styles.name}>{institution.name}</Text>
                <Text style={styles.small}>{cardLine(institution)}</Text>
                {institution.status !== 'verified' ? (
                  <Badge label={INSTITUTION_STATUS[institution.status].label} tone={INSTITUTION_STATUS[institution.status].tone} />
                ) : null}
              </View>
            </View>

            {notice ? <Notice tone={notice.tone} text={notice.text} /> : null}
            {institution.about ? <Text style={styles.about}>{institution.about}</Text> : null}

            <Facts>
              <Fact icon="location-outline" title={institution.address} detail={institution.city} />
              <Fact
                icon="people-outline"
                title={countLabel(institution.studentCount, 'student on Ruxstar', 'students on Ruxstar')}
                detail={countLabel(institution.clubCount, 'club', 'clubs')}
              />
              {institution.registrationNo ? <Fact icon="document-text-outline" title="Registration number" detail={institution.registrationNo} /> : null}
              {institution.website ? (
                <Pressable accessibilityRole="link" accessibilityLabel={`Open ${institution.website}`} onPress={() => void openLink(institution.website)}>
                  <Fact icon="globe-outline" title="Website" detail={institution.website} />
                </Pressable>
              ) : null}
            </Facts>

            <StudentPlace institution={institution} busy={busy} onLeave={() => setLeaving(true)} onTakeBack={leave} />
            {failure && !leaving ? <ErrorBanner message={failure} /> : null}

            <Section title={`Clubs (${institution.clubCount})`} />
            {clubs.loading ? (
              <ActivityIndicator color={Brand.primarySoft} />
            ) : clubs.error && !clubs.items.length ? (
              <ErrorBanner message="Could not load its clubs." onRetry={clubs.retry} />
            ) : clubs.items.length ? (
              <View>
                {clubs.items.map((c) => (
                  <CommunityRow key={c.id} community={c} onPress={openClub} />
                ))}
                {clubs.hasMore ? (
                  clubs.loadingMore ? <ActivityIndicator color={Brand.primarySoft} /> : <TextLink label="Show more clubs" onPress={clubs.loadMore} />
                ) : null}
              </View>
            ) : (
              <Text style={styles.small}>No clubs yet. Its representatives start them; its students and representatives can join.</Text>
            )}

            <ManageSection institution={institution} />
          </ScrollView>
        ) : null}
      </AsyncBoundary>

      <ConfirmSheet
        visible={leaving}
        title={`Leave ${institution?.name ?? 'this institution'}?`}
        message={failure && leaving ? failure : `You stop being its linked student and leave its clubs. ${EXIT_WARNING}`}
        confirmLabel="Leave"
        loading={busy}
        onCancel={() => {
          setLeaving(false);
          setFailure(null);
        }}
        onConfirm={leave}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three },
  cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: 16, overflow: 'hidden' },
  top: { flexDirection: 'row', gap: Spacing.three, alignItems: 'center' },
  topText: { flex: 1, gap: 4 },
  name: { ...Typography.heading, color: Brand.text },
  about: { ...Typography.body, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
  place: { gap: Spacing.two },
});
