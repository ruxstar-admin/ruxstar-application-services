import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { MultiChoiceChips } from '@/components/ui/MultiChoiceChips';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { SocialService } from '@/services/social-service';

/** What to see more of in For you. Every tap is saved. Same as the website. */
export function InterestsScreen() {
  const token = useAuthToken();
  const { data, setData, loading, error, reload } = useAsyncResource(() => SocialService.interests(token));
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const change = async (picked: string[]) => {
    if (!data || saving) return;
    const before = data;
    setSaving(true);
    setFailure(null);
    setData({ ...data, picked });
    try {
      setData(await SocialService.setInterests(token, picked));
    } catch (err) {
      Feedback.error();
      setData(before);
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer title="Your interests">
      <Text style={styles.lead}>Pick what you like, and posts about it come higher in For you. Only you can see this.</Text>
      <AsyncBoundary loading={loading && !data} error={error} hasData={!!data} onRetry={reload}>
        {data ? <MultiChoiceChips options={data.options} value={data.picked} onChange={(picked) => void change(picked)} /> : null}
      </AsyncBoundary>
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({ lead: { ...Typography.body, color: Brand.textMuted } });
