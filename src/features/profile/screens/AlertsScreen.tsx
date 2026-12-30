import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { SocialService } from '@/services/social-service';
import type { AlertKind } from '@/types/social';

const KINDS = [
  { kind: 'community', icon: 'people-outline', label: 'Community updates', line: 'Announcements and news from your colleges, clubs and communities.' },
  { kind: 'messages', icon: 'chatbubble-outline', label: 'Messages', line: 'New messages in your chats.' },
  { kind: 'offers', icon: 'pricetag-outline', label: 'New posts and offers', line: 'From people and shops you follow.' },
] as const satisfies readonly { kind: AlertKind; icon: string; label: string; line: string }[];

/** Which alerts this account's phones may show. Orders stay on. */
export function AlertsScreen() {
  const token = useAuthToken();
  const { data, setData, loading, error, reload } = useAsyncResource(() => SocialService.alertPreferences(token));
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const change = async (kind: AlertKind, on: boolean) => {
    if (!data || saving) return;
    const before = data;
    setSaving(true);
    setFailure(null);
    setData({ ...data, [kind]: on });
    try {
      setData(await SocialService.setAlert(token, kind, on));
    } catch (err) {
      Feedback.error();
      setData(before);
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer title="Phone alerts">
      <Text style={styles.lead}>What Ruxstar may alert you about. Everything still shows under Notifications.</Text>
      <AsyncBoundary loading={loading && !data} error={error} hasData={!!data} onRetry={reload}>
        {data ? (
          <>
            {KINDS.map((k) => (
              <ToggleRow key={k.kind} icon={k.icon} title={k.label} subtitle={k.line} value={data[k.kind]} onValueChange={(on) => void change(k.kind, on)} />
            ))}
            <ListRow icon="receipt-outline" title="Orders and bookings" subtitle="Orders, bookings, payments and account notices. Always on." />
          </>
        ) : null}
      </AsyncBoundary>
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({ lead: { ...Typography.body, color: Brand.textMuted } });
