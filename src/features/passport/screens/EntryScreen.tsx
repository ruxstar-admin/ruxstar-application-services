import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import { fileSize } from '@/features/coaching/lib/materials';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { shareBytes } from '@/lib/share-file';
import { PassportService } from '@/services/passport-service';
import { EntryBody } from '../components/EntryBody';

const isGone = (err: unknown) => err instanceof ApiError && err.kind === 'not_found';

/** One of your own entries: what it says, its private file, who sees it, and Edit and Delete. */
export function EntryScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload, setData } = useAsyncResource(async () => {
    const [entry, privacy] = await Promise.all([PassportService.entry(token, id), PassportService.privacy(token)]);
    return { entry, isPublic: privacy.visibility === 'selected' };
  }, id);
  useRefetchOnFocus(reload);
  const [busy, setBusy] = useState<'file' | 'show' | 'delete' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const run = async (what: NonNullable<typeof busy>, work: () => Promise<void>) => {
    if (busy) return;
    setBusy(what);
    setFailure(null);
    try {
      await work();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const openFile = () =>
    run('file', async () => {
      const file = data?.entry.attachment;
      if (!file) return;
      const bytes = await PassportService.file(token, id);
      if (!(await shareBytes(bytes, { folder: 'passport', name: file.name, mimeType: file.contentType }))) setFailure('This device can’t open files from the app.');
    });

  const show = (shown: boolean) =>
    run('show', async () => {
      const entry = await withActionKey(`passport.show.${id}`, shown, (idempotencyKey) => PassportService.update(token, id, { shown }, { idempotencyKey }));
      Feedback.success();
      setData((prev) => ({ entry, isPublic: !!prev?.isPublic }));
    });

  const remove = () =>
    run('delete', async () => {
      try {
        await PassportService.remove(token, id);
      } catch (err) {
        // Already deleted, here or on the website.
        if (!isGone(err)) {
          setDeleting(false);
          throw err;
        }
      }
      Feedback.success();
      setDeleting(false);
      router.back();
    });

  const gone = isGone(error);
  const entry = gone ? undefined : data?.entry;
  const visible = !!entry?.shown && !!data?.isPublic;

  return (
    <ScreenContainer title="Passport entry">
      {gone ? <EmptyState icon="document-outline" title="This entry isn’t here" message="It may have been deleted." /> : null}
      <AsyncBoundary loading={loading} error={gone ? null : error} hasData={!!entry || gone} onRetry={reload}>
        {entry ? (
          <>
            {failure ? <ErrorBanner message={failure} /> : null}
            <EntryBody entry={entry} />

            {entry.attachment ? (
              <>
                <Section title="Private file" />
                <ListRow
                  icon="document-attach-outline"
                  title={entry.attachment.name}
                  subtitle={`${fileSize(entry.attachment.bytes)} · Only you can open it`}
                  right={busy === 'file' ? <ActivityIndicator color={Brand.primarySoft} /> : undefined}
                  onPress={() => void openFile()}
                />
              </>
            ) : null}

            <Section title="Who can see this" />
            <ToggleRow
              icon={visible ? 'eye-outline' : 'eye-off-outline'}
              title="Show on my profile"
              subtitle={
                visible ? 'Anyone who opens your profile sees it' : entry.shown ? 'Your passport is private, so only you see it for now' : 'Only you see it'
              }
              value={entry.shown}
              onValueChange={(on) => void show(on)}
            />
            <TextLink label="Passport privacy" muted onPress={() => router.push('/(customer)/passport/privacy')} />

            <View style={styles.actions}>
              <PrimaryButton label="Edit" variant="outline" onPress={() => router.push({ pathname: '/(customer)/passport/entry/[id]/edit', params: { id } })} />
              <ListRow icon="trash-outline" title="Delete entry" destructive onPress={() => setDeleting(true)} />
            </View>
          </>
        ) : null}
      </AsyncBoundary>

      <ConfirmSheet
        visible={deleting}
        title="Delete this entry?"
        message={entry?.attachment ? 'It leaves your passport and My Journey, and its file is deleted. This can’t be undone.' : 'It leaves your passport and My Journey. This can’t be undone.'}
        confirmLabel="Delete"
        loading={busy === 'delete'}
        onConfirm={() => void remove()}
        onCancel={() => setDeleting(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  actions: { gap: Spacing.two, marginTop: Spacing.four },
});
