import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card, Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { EnrolmentFacts } from '@/features/institutions/components/EnrolmentFacts';
import { correctionText, enrolmentBadge, EXIT_WARNING } from '@/features/institutions/lib/enrolment';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey, type WriteOptions } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import { PassportService } from '@/services/passport-service';
import type { MyEnrolment } from '@/types/institution';

const WHY = [
  { key: 'graduated', label: 'I graduated' },
  { key: 'left', label: 'I left or moved' },
] as const;
type Ask = 'withdraw' | 'exit' | 'take-back';

function CollegeCard({ enrolment }: { enrolment: MyEnrolment }) {
  const badge = enrolmentBadge(enrolment);
  return (
    <Card>
      <View style={styles.head}>
        <Text style={styles.name}>{enrolment.institution.name}</Text>
        <Badge label={badge.label} tone={badge.tone} />
      </View>
      <EnrolmentFacts enrolment={enrolment} mine />
    </Card>
  );
}

/** Your college, what it can see, withdrawing that or leaving; your open requests; and the colleges before. */
export function MyCollegesScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(() => PassportService.colleges(token));
  useRefetchOnFocus(reload);
  const [asking, setAsking] = useState<{ what: Ask; at: MyEnrolment } | null>(null);
  const [why, setWhy] = useState<(typeof WHY)[number]['key'] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const ask = (what: Ask, at: MyEnrolment) => {
    setFailure(null);
    setWhy(null);
    setAsking({ what, at });
  };
  const cancel = () => setAsking(null);
  const run = async (send: (institutionId: string, options: WriteOptions) => Promise<unknown>) => {
    if (!asking) return;
    const { what, at } = asking;
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey(`passport-college-${what}`, { link: at.id, why }, (idempotencyKey) => send(at.institution.id, { idempotencyKey }));
      Feedback.success();
      setAsking(null);
      reload();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const name = asking?.at.institution.name ?? 'this college';
  const current = data?.current;
  const empty = data && !current && !data.requests.length && !data.history.length;

  return (
    <ScreenContainer title="Institution access">
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload}>
        {empty ? (
          <EmptyState
            icon="business-outline"
            title="No college yet"
            message="Ask to join your college and choose what it can see. It gets nothing until it approves you."
            actionLabel="Find my college"
            onAction={() => router.push('/(customer)/community/find')}
          />
        ) : null}

        {current ? (
          <>
            <Section title="Your college" />
            <CollegeCard enrolment={current} />
            {current.accessActive ? (
              <ListRow icon="eye-off-outline" title="Withdraw access" subtitle="You stay its student, but it stops seeing your details" onPress={() => ask('withdraw', current)} />
            ) : null}
            <ListRow icon="exit-outline" title="I’m out of this college" subtitle="End your link now" destructive onPress={() => ask('exit', current)} />
          </>
        ) : null}

        {data?.requests.length ? <Section title="Requests" /> : null}
        {data?.requests.map((r) => (
          <View key={r.id} style={styles.block}>
            <CollegeCard enrolment={r} />
            {r.status === 'correction_requested' ? <Notice tone="warning" text={correctionText(r)} /> : null}
            <ListRow
              icon="create-outline"
              title={r.status === 'correction_requested' ? 'Fix and send again' : 'See or change my request'}
              onPress={() => router.push({ pathname: '/(customer)/institution/join/[id]', params: { id: r.institution.id } })}
            />
            <ListRow icon="close-circle-outline" title="Take back my request" destructive onPress={() => ask('take-back', r)} />
          </View>
        ))}

        {data?.history.length ? <Section title="Before" /> : null}
        {data?.history.map((h) => (
          <CollegeCard key={h.id} enrolment={h} />
        ))}
      </AsyncBoundary>

      <ConfirmSheet
        visible={asking?.what === 'withdraw'}
        title={`Withdraw ${name}’s access?`}
        message={failure ?? 'It stops seeing your details now. You stay its student, and records it issued stay in your passport. You can’t turn this access back on in the app.'}
        confirmLabel="Withdraw access"
        loading={busy}
        onConfirm={() => void run((id, options) => PassportService.withdrawConsent(token, id, options))}
        onCancel={cancel}
      />
      <ConfirmSheet
        visible={asking?.what === 'take-back'}
        title={`Take back your request to ${name}?`}
        message={failure ?? 'The college no longer sees it. You can ask again later.'}
        confirmLabel="Take it back"
        loading={busy}
        onConfirm={() => void run((id, options) => InstitutionService.leave(token, id, options))}
        onCancel={cancel}
      />
      <BottomSheet visible={asking?.what === 'exit'} onClose={cancel} title={`Leave ${name}?`}>
        <Text style={styles.message}>{EXIT_WARNING}</Text>
        <View style={styles.chips}>
          <ChoiceChips options={WHY} value={why as 'graduated'} onChange={setWhy} secondary />
        </View>
        <Text style={styles.small}>{why === 'graduated' ? 'You’ll be listed as Alumni.' : why === 'left' ? 'You’ll be listed as a former student.' : 'Choose one to go on.'}</Text>
        {failure ? <ErrorBanner message={failure} /> : null}
        <PrimaryButton label="Leave now" disabled={!why} loading={busy} onPress={() => void run((id, options) => PassportService.exitCollege(token, id, why === 'graduated', options))} />
        <PrimaryButton label="Cancel" variant="outline" disabled={busy} onPress={cancel} />
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { ...Typography.bodyStrong, color: Brand.text, flex: 1 },
  block: { gap: Spacing.two },
  message: { ...Typography.body, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
  chips: { marginHorizontal: -Spacing.three },
});
