import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DateStrip } from '@/components/booking';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { istDayKey } from '@/lib/booking/days';
import { Feedback } from '@/lib/haptics';
import { HallsService } from '@/services/hall-service';
import { emptyVisit, END_CLOCKS, START_CLOCKS, toVisitInput, visitErrors, type VisitDraft } from '../lib/forms';

/** Visits are offered from 8 am to 9 pm. */
const FROM = START_CLOCKS.filter((c) => c.key >= '08:00' && c.key <= '20:45');
const TO = END_CLOCKS.filter((c) => c.key >= '08:15' && c.key <= '21:00');
const DAYS = 30;
const MESSAGE_MAX = 500;

/** Asking a venue for a site visit: a day, a time window, a phone number and what the event is. */
export function VisitRequestScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const [today] = useState(() => istDayKey(Date.now()));
  const [draft, setDraft] = useState<VisitDraft>(() => emptyVisit(today));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const errors = visitErrors(draft, today);
  const set = (patch: Partial<VisitDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const send = async () => {
    if (Object.keys(errors).length) {
      setShown(true);
      Feedback.error();
      return;
    }
    setBusy(true);
    setFailure(null);
    const body = toVisitInput(draft);
    try {
      await withActionKey('hall-visit', { id, body }, (idempotencyKey) => HallsService.requestVisit(token, id, body, { idempotencyKey }));
      Feedback.success();
      router.replace('/(customer)/halls/visits');
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const shownErrors = shown ? errors : {};
  return (
    <ScreenContainer title="Ask for a site visit" footer={<PrimaryButton label="Ask the venue" loading={busy} onPress={() => void send()} />}>
      <Text style={styles.lead}>{`${name ? `${name} will` : 'The venue will'} confirm the time or suggest another. You’ll get a notification either way.`}</Text>

      <Section title="Day" />
      <View style={styles.bleed}>
        <DateStrip value={draft.date} onChange={(date) => set({ date })} count={DAYS} />
      </View>
      {shownErrors.date ? <Text style={styles.error}>{shownErrors.date}</Text> : null}

      <Section title="Time" />
      <View style={styles.row}>
        <View style={styles.flex}>
          <KeyedSelectField label="From" value={draft.from} options={FROM} onChange={(from) => set({ from })} />
        </View>
        <View style={styles.flex}>
          <KeyedSelectField label="To" value={draft.to} options={TO} onChange={(to) => set({ to })} error={shownErrors.time} />
        </View>
      </View>

      <InputField
        label="Phone (optional)"
        value={draft.phone}
        onChangeText={(phone) => set({ phone })}
        keyboardType="phone-pad"
        maxLength={14}
        placeholder="Your account’s number if left blank"
        error={shownErrors.phone}
      />
      <InputField
        label="Message (optional)"
        value={draft.message}
        onChangeText={(message) => set({ message })}
        multiline
        maxLength={MESSAGE_MAX}
        showCount
        placeholder="The occasion, the date you have in mind, how many guests"
        error={shownErrors.message}
      />
      {failure ? <ErrorBanner message={failure} /> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, fontSize: 15, color: Brand.textMuted },
  bleed: { marginHorizontal: -Spacing.three },
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  error: { ...Typography.caption, color: Brand.error },
});
