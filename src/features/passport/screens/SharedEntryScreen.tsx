import { useLocalSearchParams } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { ApiError } from '@/lib/api-error';
import { PassportService } from '@/services/passport-service';
import { EntryBody } from '../components/EntryBody';

/** An entry someone shares, read again from what they share now, so one they have since hidden doesn't open. */
export function SharedEntryScreen() {
  const token = useAuthToken();
  const { owner, id } = useLocalSearchParams<{ owner: string; id: string }>();
  const { data, loading, error, reload } = useAsyncResource(() => PassportService.ofUser(token, owner), owner);
  const entry = data?.entries.find((e) => e.id === id);
  const missing = data ? !entry : error instanceof ApiError && error.kind === 'not_found';

  return (
    <ScreenContainer title="Passport entry">
      {missing ? <EmptyState icon="lock-closed-outline" title="This entry isn’t shared" message="Its owner may have hidden or deleted it." /> : null}
      <AsyncBoundary loading={loading} error={missing ? null : error} hasData={!!data || missing} onRetry={reload}>
        {entry ? <EntryBody entry={entry} /> : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}
