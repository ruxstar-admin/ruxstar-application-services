import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Typography } from '@/constants/theme';
import { Notice, PickCard, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { PassportService } from '@/services/passport-service';
import type { PassportEntry, PassportOverview, PassportVisibility } from '@/types/passport';
import { SECTION_KEYS, SECTIONS } from '../lib/passport';

const withEntry = (p: PassportOverview, entry: PassportEntry): PassportOverview => ({
  ...p,
  sections: { ...p.sections, [entry.section]: p.sections[entry.section].map((e) => (e.id === entry.id ? entry : e)) },
});

/** Who can see the passport: nobody but you, or only the entries switched on here. One change is saved at a time. */
export function PrivacyScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { data, loading, error, reload, setData } = useAsyncResource(() => PassportService.overview(token));
  useRefetchOnFocus(reload);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await work();
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const choose = (visibility: PassportVisibility) => {
    if (!data || visibility === data.privacy.visibility) return;
    void run(async () => {
      const privacy = await PassportService.setVisibility(token, visibility);
      setData((prev) => ({ ...(prev ?? data), privacy }));
    });
  };

  const show = (entry: PassportEntry, shown: boolean) =>
    run(async () => {
      const after = await withActionKey(`passport.show.${entry.id}`, shown, (idempotencyKey) => PassportService.update(token, entry.id, { shown }, { idempotencyKey }));
      if (data) setData((prev) => withEntry(prev ?? data, after));
    });

  const entries = data ? SECTION_KEYS.flatMap((s) => data.sections[s]) : [];
  const marked = entries.filter((e) => e.shown).length;
  const isPublic = data?.privacy.visibility === 'selected';

  return (
    <ScreenContainer title="Passport privacy">
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload}>
        {data ? (
          <>
            {failure ? <ErrorBanner message={failure} /> : null}
            <PickCard title="Private" lines={['Only you see your entries and My Journey.']} picked={!isPublic} disabled={busy} onPress={() => choose('private')} />
            <PickCard
              title="Selected entries"
              lines={['Anyone who opens your profile sees the entries switched on below, and nothing else.']}
              note={!isPublic && marked ? `${marked === 1 ? '1 entry is' : `${marked} entries are`} switched on and would show straight away.` : null}
              picked={isPublic}
              disabled={busy}
              onPress={() => choose('selected')}
            />
            <Notice text="My Journey and the files you attach are never shown to other people." />

            <Section title="Entries to show" />
            {entries.length ? (
              <>
                {isPublic ? null : <Text style={styles.small}>Your passport is private, so these stay hidden until you pick Selected entries.</Text>}
                {entries.map((e) => (
                  <ToggleRow
                    key={e.id}
                    icon={isPublic && e.shown ? 'eye-outline' : 'eye-off-outline'}
                    title={e.title}
                    subtitle={SECTIONS[e.section].label}
                    value={e.shown}
                    onValueChange={(on) => void show(e, on)}
                  />
                ))}
              </>
            ) : (
              <Text style={styles.small}>You haven’t added any entries yet.</Text>
            )}

            <Section title="Certificates" />
            <Text style={styles.small}>Certificates from your college have their own switch. One you show stays on your profile even while your passport is private.</Text>
            <ListRow icon="ribbon-outline" title="Choose which certificates to show" onPress={() => router.push('/(customer)/certificates')} />
          </>
        ) : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  small: { ...Typography.caption, color: Brand.textMuted },
});
