import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Typography } from '@/constants/theme';
import { Notice } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CommunityService } from '@/services/community-service';
import { InstitutionService } from '@/services/institution-service';
import { checkJoin, type JoinDraft } from '../lib/institution';

/**
 * Asks to be linked to an institution as its student, with what helps its representatives find you. From its college
 * community (`community`), it joins the community, which asks the same.
 */
export function JoinInstitutionScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id, community } = useLocalSearchParams<{ id: string; community?: string }>();
  const page = useAsyncResource(async () => {
    const [institution, mine] = await Promise.all([InstitutionService.get(token, id), InstitutionService.mine(token)]);
    return { institution, mine };
  }, id);
  const [draft, setDraft] = useState<JoinDraft>({ course: '', year: '', rollNo: '' });
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const { body, errors } = checkJoin(draft);
  const set = (field: keyof JoinDraft) => (value: string) => setDraft((d) => ({ ...d, [field]: field === 'year' ? value.replace(/\D/g, '') : value }));

  const current = page.data?.mine.student;
  const elsewhere = current && current.institution.id !== id ? current.institution.name : null;

  const submit = async () => {
    setShown(true);
    if (Object.keys(errors).length) return;
    setSaving(true);
    setFailure(null);
    try {
      if (community) {
        await withActionKey('community-join', { id: community, body }, (idempotencyKey) => CommunityService.join(token, community, { idempotencyKey }, body));
      } else {
        await withActionKey('institution-join', { id, body }, (idempotencyKey) => InstitutionService.join(token, id, body, { idempotencyKey }));
      }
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
    <ScreenContainer title="Ask to join" footer={<PrimaryButton label="Send request" onPress={submit} loading={saving} disabled={!page.data} />}>
      <AsyncBoundary loading={page.loading} error={page.error} hasData={!!page.data} onRetry={page.reload}>
        {page.data ? (
          <>
            <Text style={styles.lead}>
              {`${page.data.institution.name}’s representatives check that you study there. Once they approve you, you’re in its community and can join its clubs.`}
            </Text>
            {elsewhere ? <Notice tone="warning" text={`You are linked to ${elsewhere}. If they approve you here, that link ends: you can be linked to one at a time.`} /> : null}
            <InputField label="Course" value={draft.course} onChangeText={set('course')} maxLength={80} placeholder="Like B.Tech CSE or Class 12" error={shown ? errors.course : undefined} />
            <InputField
              label="Year of study"
              value={draft.year}
              onChangeText={set('year')}
              keyboardType="number-pad"
              maxLength={2}
              placeholder="1 to 10"
              error={shown ? errors.year : undefined}
            />
            <InputField label="Roll number" value={draft.rollNo} onChangeText={set('rollNo')} maxLength={40} autoCapitalize="characters" error={shown ? errors.rollNo : undefined} />
            <Text style={styles.small}>All optional, but they help its representatives know it’s you.</Text>
            {failure ? <ErrorBanner message={failure} onRetry={submit} /> : null}
          </>
        ) : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
});
