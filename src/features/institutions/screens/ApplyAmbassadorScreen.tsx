import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import type { AmbassadorPosition } from '@/types/institution';
import { openPositions, PITCH_MAX, PITCH_MIN, POSITION_LABEL, POSTS_AND_RUNS_EVENTS } from '../lib/ambassadors';

/** A linked student applies for one open campus ambassador position, with a pitch for its representatives and Ruxstar. */
export function ApplyAmbassadorScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const held = useAsyncResource(() => InstitutionService.ambassadors(token, id), id);
  const open = held.data ? openPositions(held.data.items) : [];

  const [picked, setPicked] = useState<AmbassadorPosition | null>(null);
  const [pitch, setPitch] = useState('');
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const position = picked && open.includes(picked) ? picked : (open[0] ?? null);
  const ready = !!position && pitch.trim().length >= PITCH_MIN;

  const submit = async () => {
    if (!position) return;
    setSaving(true);
    setFailure(null);
    const body = { position, pitch: pitch.trim() };
    try {
      await withActionKey('ambassador-apply', { id, body }, (idempotencyKey) => InstitutionService.applyAmbassador(token, id, body, { idempotencyKey }));
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer title="Apply to be an ambassador" footer={<PrimaryButton label="Send application" onPress={submit} disabled={!ready} loading={saving} />}>
      <AsyncBoundary loading={held.loading && !held.data} error={held.error} hasData={!!held.data} onRetry={held.reload}>
        <Text style={styles.lead}>Its representatives can back your application, and Ruxstar decides. One application at a time.</Text>
        {open.length ? (
          <>
            <Section title="Position" />
            <ChoiceChips options={open.map((key) => ({ key, label: POSITION_LABEL[key] }))} value={position ?? open[0]!} onChange={setPicked} />
            {position && POSTS_AND_RUNS_EVENTS.includes(position) ? (
              <Text style={styles.small}>{`As its ${POSITION_LABEL[position].toLowerCase()}, you can post in the college community and run its events.`}</Text>
            ) : null}
            <InputField
              label="Why you?"
              value={pitch}
              onChangeText={setPitch}
              placeholder="What you’d do for students here, and what you’ve done before"
              multiline
              maxLength={PITCH_MAX}
              showCount
              hint={pitch.trim().length < PITCH_MIN ? `At least ${PITCH_MIN} characters.` : undefined}
            />
          </>
        ) : (
          <Notice text="Every position is taken right now. Check again later." />
        )}
        {failure ? <ErrorBanner message={failure} /> : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted, paddingHorizontal: Spacing.one },
});
