import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { StaysService } from '@/services/stays-service';
import type { ComplaintTopic, StayReservation } from '@/types/stays';
import { COMPLAINT_TEXT, TOPICS, TOPIC_LABEL } from '../lib/complaints';
import { momentText } from '../lib/stays';

/** Problems while living there, like no water. The property reads and answers; it doesn't hold the owner's money. */
export function ReportProblem({ stay }: { stay: StayReservation }) {
  const token = useAuthToken();
  const { data, error, reload } = useAsyncResource(() => StaysService.complaints(token, stay.id), stay.id);
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<ComplaintTopic>('water');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const canReport = stay.status === 'moved_in';
  if (!canReport && !data?.length) return null;

  const send = async () => {
    setBusy(true);
    setFailure(null);
    const body = { topic, text: text.trim() };
    try {
      await withActionKey('stay-complaint', { id: stay.id, ...body }, (idempotencyKey) => StaysService.complain(token, stay.id, body, { idempotencyKey }));
      Feedback.success();
      setOpen(false);
      setText('');
      reload();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Text style={styles.strong}>Problems at the property</Text>
      <Text style={styles.muted}>Tell the property about water, food, repairs and so on. They answer here, and the Ruxstar team can see it too.</Text>
      {error && !data ? <ErrorBanner message={errorText(error)} onRetry={reload} /> : null}
      {data?.map((c) => (
        <View key={c.id} style={styles.item}>
          <View style={styles.head}>
            <Text style={[styles.strong, styles.flex]}>{TOPIC_LABEL[c.topic]}</Text>
            <Badge label={c.status === 'open' ? 'Waiting' : 'Answered'} tone={c.status === 'open' ? 'warning' : 'success'} />
          </View>
          <Text style={styles.muted}>{`“${c.text}” · ${momentText(c.at)}`}</Text>
          {c.reply ? <Text style={styles.text}>{`Property: ${c.reply}`}</Text> : null}
        </View>
      ))}
      {canReport ? <PrimaryButton label="Report a problem" variant="outline" onPress={() => setOpen(true)} /> : null}
      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Report a problem">
        <Text style={styles.muted}>What is it about?</Text>
        <ChoiceChips options={TOPICS} value={topic} onChange={setTopic} />
        <InputField label="What’s wrong" value={text} onChangeText={setText} placeholder="Like “No water since this morning”" multiline maxLength={COMPLAINT_TEXT.max} showCount />
        {failure ? <ErrorBanner message={failure} /> : null}
        <PrimaryButton label="Send to the property" loading={busy} disabled={text.trim().length < COMPLAINT_TEXT.min} onPress={() => void send()} />
        <PrimaryButton label="Not now" variant="outline" disabled={busy} onPress={() => setOpen(false)} />
      </BottomSheet>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  item: { gap: 4, paddingVertical: Spacing.two, borderTopWidth: 1, borderTopColor: Brand.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  text: { ...Typography.body, fontSize: 15, color: Brand.text },
});
