import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Card, Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { openableUrl, openLink } from '@/lib/open-link';
import { shareFromLink } from '@/lib/share-file';
import { InstitutionService } from '@/services/institution-service';
import type { Institution, WelcomeKit } from '@/types/institution';
import { canDecide, KIT_STATUS, kitNotice, NOTE_MAX, NOTE_MIN, noteReady } from '../lib/welcome-kit';

/**
 * The welcome kit Ruxstar sends a newly verified college, for its representatives: the announcement, the poster, a QR code
 * to print for the campus and a reel. Verified representatives approve it, which posts the announcement, or ask for changes.
 */
export function WelcomeKitScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useAsyncResource(async (): Promise<{ institution: Institution; kit: WelcomeKit | null }> => {
    const institution = await InstitutionService.get(token, id);
    try {
      return { institution, kit: await InstitutionService.welcomeKit(token, id) };
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'not_found') return { institution, kit: null };
      throw err;
    }
  }, id);
  useRefetchOnFocus(data.reload);
  const institution = data.data?.institution;
  const setKit = (kit: WelcomeKit) => institution && data.setData({ institution, kit });
  const verified = data.data?.institution.me.representative === 'verified';
  const kit = data.data?.kit ?? null;

  const [approving, setApproving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState<'qr' | 'poster' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const decide = async (what: 'approve' | 'changes') => {
    setBusy(true);
    setFailure(null);
    try {
      const after =
        what === 'approve'
          ? await withActionKey('welcome-kit-approve', { id }, (idempotencyKey) => InstitutionService.approveWelcomeKit(token, id, { idempotencyKey }))
          : await withActionKey('welcome-kit-changes', { id, note: note.trim() }, (idempotencyKey) =>
              InstitutionService.requestWelcomeKitChanges(token, id, note.trim(), { idempotencyKey }),
            );
      Feedback.success();
      setKit(after);
      setNote('');
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
      setApproving(false);
      setAsking(false);
    }
  };

  const save = async (which: 'qr' | 'poster', url: string) => {
    setSaving(which);
    setFailure(null);
    try {
      await shareFromLink(url, { folder: ['welcome-kit', id], name: which === 'qr' ? 'campus-qr-code.png' : 'welcome-poster.jpg', mimeType: which === 'qr' ? 'image/png' : 'image/jpeg' });
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setSaving(null);
    }
  };

  const reel = openableUrl(kit?.reelUrl);
  const poster = kit?.poster ?? null;

  return (
    <ScreenContainer
      title="Welcome kit"
      footer={
        kit && canDecide(kit, verified) ? (
          <View style={styles.actions}>
            <PrimaryButton label="Approve and post it" onPress={() => setApproving(true)} disabled={busy} />
            <PrimaryButton label="Ask for changes" variant="outline" onPress={() => setAsking(true)} disabled={busy} />
          </View>
        ) : undefined
      }
    >
      <AsyncBoundary loading={data.loading && !data.data} error={data.error} hasData={!!data.data} onRetry={data.reload}>
        {data.data && !kit ? (
          <EmptyState icon="gift-outline" title="Not ready yet" message="Ruxstar is preparing your welcome kit. You’ll get a notification when it’s ready to look over." />
        ) : null}
        {kit ? (
          <>
            <View style={styles.status}>
              <Badge label={KIT_STATUS[kit.status].label} tone={KIT_STATUS[kit.status].tone} />
            </View>
            <Notice tone={kitNotice(kit, verified).tone} text={kitNotice(kit, verified).text} />
            {failure ? <ErrorBanner message={failure} /> : null}
            {kit.status === 'approved' && kit.postId ? (
              <ListRow icon="megaphone-outline" title="See the announcement" onPress={() => router.push({ pathname: '/(customer)/post/[id]', params: { id: kit.postId! } })} />
            ) : null}

            <Section title="Announcement" />
            <Card>
              <Text style={styles.body}>{kit.announcement}</Text>
            </Card>

            {poster ? (
              <>
                <Section title="Poster" />
                <Image
                  source={{ uri: poster.url }}
                  style={[styles.poster, { aspectRatio: poster.width && poster.height ? poster.width / poster.height : 3 / 4 }]}
                  contentFit="cover"
                  accessibilityLabel="The welcome poster"
                />
                <TextLink label={saving === 'poster' ? 'Getting the poster…' : 'Save or share the poster'} onPress={() => void save('poster', poster.url)} />
              </>
            ) : null}

            <Section title="QR code" />
            <Text style={styles.small}>Print it for the campus: it opens the college community at {kit.link}</Text>
            <View style={styles.qrWrap}>
              <Image source={{ uri: kit.qr.url }} style={styles.qr} contentFit="contain" accessibilityLabel="QR code to the college community" />
            </View>
            <PrimaryButton label="Save or share the QR code" variant="outline" onPress={() => void save('qr', kit.qr.url)} loading={saving === 'qr'} />

            {reel ? (
              <>
                <Section title="Reel" />
                <ListRow icon="play-circle-outline" title="Watch the reel" subtitle={reel} onPress={() => void openLink(reel)} />
              </>
            ) : null}
          </>
        ) : null}
      </AsyncBoundary>

      <ConfirmSheet
        visible={approving}
        title="Approve the welcome kit?"
        message="The announcement, with the poster, is posted in the college community as you, and its members are told."
        confirmLabel="Approve and post"
        loading={busy}
        onConfirm={() => void decide('approve')}
        onCancel={() => setApproving(false)}
      />
      <BottomSheet visible={asking} onClose={() => setAsking(false)} title="Ask for changes">
        <View style={styles.sheet}>
          <InputField
            label="What should Ruxstar change?"
            value={note}
            onChangeText={setNote}
            placeholder="For example, the announcement’s wording or the poster’s photo"
            multiline
            maxLength={NOTE_MAX}
            showCount
            hint={note.trim().length < NOTE_MIN ? `At least ${NOTE_MIN} characters.` : undefined}
          />
          <PrimaryButton label="Send to Ruxstar" onPress={() => void decide('changes')} disabled={!noteReady(note)} loading={busy} />
          <TextLink label="Cancel" muted onPress={() => setAsking(false)} />
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  actions: { gap: Spacing.two },
  status: { flexDirection: 'row' },
  body: { ...Typography.body, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted, paddingHorizontal: Spacing.one },
  poster: { width: '100%', borderRadius: Radius.md, backgroundColor: Brand.surface },
  qrWrap: { alignSelf: 'center', padding: Spacing.three, borderRadius: Radius.md, backgroundColor: '#FFFFFF' },
  qr: { width: 200, height: 200 },
  sheet: { gap: Spacing.three },
});
