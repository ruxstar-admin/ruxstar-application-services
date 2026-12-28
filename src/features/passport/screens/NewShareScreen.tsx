import { useRef, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Checkbox } from '@/components/ui/Checkbox';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { DayPicker, TimePicker } from '@/components/ui/DayTimePicker';
import { DetailLine } from '@/components/ui/DetailLine';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { QrCode } from '@/features/kyc/components/QrCode';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { PassportService } from '@/services/passport-service';
import { PassportShareService } from '@/services/passport-share-service';
import type { CreatedShare, PassportShareCreate } from '@/types/passport';
import { DAYS_MAX, emptyShare, LABEL_MAX, LENGTHS, momentText, shareables, shareBody, type Moment, type Shareable, type ShareDraft } from '../lib/share';

const START_OPTIONS = [
  { key: 'now', label: 'Start now' },
  { key: 'later', label: 'Start later' },
] as const;

function MomentPicker({ value, onChange }: { value: Moment; onChange: (value: Moment) => void }) {
  return (
    <View style={styles.pickers}>
      <DayPicker value={value.day} onChange={(day) => onChange({ ...value, day })} days={DAYS_MAX} />
      <TimePicker value={value.time} onChange={(time) => onChange({ ...value, time })} startHour={0} endHour={23} />
    </View>
  );
}

/** The new link and its QR code. The API never gives them again. */
function Created({ made }: { made: CreatedShare }) {
  const router = useRouter();
  const { share, shareUrl } = made;
  const scheduled = share.status === 'scheduled';
  return (
    <ScreenContainer
      title="Ready to share"
      footer={
        <>
          <PrimaryButton label="Send the link" onPress={() => void Share.share({ message: shareUrl }).catch(() => undefined)} />
          <PrimaryButton label="Done" variant="outline" onPress={() => router.back()} />
        </>
      }
    >
      <View style={styles.qr}>
        <QrCode value={shareUrl} size={240} label="QR code for your shared passport" />
      </View>
      <Notice tone="warning" text="This QR code and link are shown only now. Save or send them before you leave this screen." />
      <DetailLine label="Link" value={shareUrl} copyable />
      <DetailLine label={scheduled ? 'Works from' : 'Works until'} value={scheduled ? `${momentText(share.startsAt)} to ${momentText(share.endsAt)}` : momentText(share.endsAt)} />
      <DetailLine label="Files" value={share.allowDownload ? 'Can be downloaded' : 'View only'} />
      <Text style={styles.small}>In the Ruxstar app, people open it from Passport options, Open a Shared Passport. Anyone who has it can use it, so send it only to people you trust. You can revoke it any time.</Text>
    </ScreenContainer>
  );
}

function ShareForm({ items, entryId, recordId, onMade }: { items: Shareable[]; entryId?: string; recordId?: string; onMade: (made: CreatedShare) => void }) {
  const token = useAuthToken();
  const [draft, setDraft] = useState<ShareDraft>(() => ({ ...emptyShare, entryIds: entryId ? [entryId] : [], recordIds: recordId ? [recordId] : [] }));
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // The same body again after a failed try, so a retry can't make a second link.
  const built = useRef<PassportShareCreate | null>(null);
  const change = (patch: Partial<ShareDraft>) => {
    built.current = null;
    setFailure(null);
    setDraft((d) => ({ ...d, ...patch }));
  };
  const listOf = (item: Shareable) => (item.type === 'entry' ? 'entryIds' : 'recordIds');
  const isOn = (item: Shareable) => draft[listOf(item)].includes(item.id);
  const toggle = (item: Shareable) => {
    const key = listOf(item);
    change({ [key]: isOn(item) ? draft[key].filter((x) => x !== item.id) : [...draft[key], item.id] });
  };
  const withFiles = items.some((i) => i.hasFile && isOn(i));

  const create = async () => {
    if (!built.current) {
      const { body, problem } = shareBody(draft);
      if (!body) {
        Feedback.error();
        setFailure(problem);
        return;
      }
      built.current = body;
    }
    const body = built.current;
    setSaving(true);
    setFailure(null);
    try {
      const made = await withActionKey('passport-share', body, (idempotencyKey) => PassportShareService.create(token, body, { idempotencyKey }));
      Feedback.success();
      onMade(made);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer
      title="Temporary QR"
      footer={
        <>
          {failure ? <ErrorBanner message={failure} /> : null}
          <PrimaryButton label="Generate QR and link" onPress={() => void create()} loading={saving} />
        </>
      }
    >
      <Text style={styles.lead}>People with the QR code or link see only what you pick here, even if your passport is private.</Text>
      <Section title="What to share" />
      {items.map((item) => (
        <Checkbox key={`${item.type}-${item.id}`} checked={isOn(item)} onChange={() => toggle(item)} accessibilityLabel={`${item.title}, ${item.line}${item.hasFile ? ', with its file' : ''}`}>
          <View style={styles.item}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.small}>{item.hasFile ? `${item.line} · with its file` : item.line}</Text>
          </View>
        </Checkbox>
      ))}

      <Section title="When" />
      <View style={styles.chips}>
        <ChoiceChips options={START_OPTIONS} value={draft.later ? 'later' : 'now'} onChange={(key) => change({ later: key === 'later' })} secondary />
      </View>
      {draft.later ? <MomentPicker value={draft.start} onChange={(start) => change({ start })} /> : null}
      <Text style={styles.label}>For how long</Text>
      <View style={styles.chips}>
        <ChoiceChips options={LENGTHS} value={draft.length} onChange={(length) => change({ length })} secondary />
      </View>
      {draft.length === 'custom' ? <MomentPicker value={draft.end} onChange={(end) => change({ end })} /> : null}

      <Section title="Files" />
      <ToggleRow
        icon="download-outline"
        title="Allow downloads"
        subtitle={draft.allowDownload ? 'People can save the files' : withFiles ? 'View only. PDFs can’t be opened in the app without this' : 'View only'}
        value={draft.allowDownload}
        onValueChange={(allowDownload) => change({ allowDownload })}
      />
      <InputField label="Name (optional)" value={draft.label} onChangeText={(label) => change({ label })} maxLength={LABEL_MAX} placeholder="Like: Internship at Acme" hint="People who open it see this too." />
      <Notice text="Your name and the viewer’s are printed over the page, but the app can’t stop someone taking a screenshot." />
    </ScreenContainer>
  );
}

/** Makes a temporary QR code and link to chosen parts of your passport. */
export function NewShareScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { entryId, recordId } = useLocalSearchParams<{ entryId?: string; recordId?: string }>();
  const { data, loading, error, reload } = useAsyncResource(async () => shareables(await PassportService.overview(token)));
  const [made, setMade] = useState<CreatedShare | null>(null);

  if (made) return <Created made={made} />;
  if (data?.length) return <ShareForm items={data} entryId={entryId} recordId={recordId} onMade={setMade} />;
  return (
    <ScreenContainer title="Temporary QR">
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload}>
        <EmptyState
          icon="document-outline"
          title="Nothing to share yet"
          message="Add something to your passport first, or wait for a record from your college."
          actionLabel="Add an entry"
          onAction={() => router.replace('/(customer)/passport/entry/new')}
        />
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
  label: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  title: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  item: { flex: 1, gap: 2 },
  chips: { marginHorizontal: -Spacing.three },
  pickers: { marginHorizontal: -Spacing.three, gap: Spacing.two },
  qr: { alignSelf: 'center', padding: Spacing.two, borderRadius: Radius.lg, backgroundColor: '#FFFFFF' },
});
