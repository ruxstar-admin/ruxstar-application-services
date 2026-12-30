import { useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { CUSTOMER_DESIGN, DESIGN_RULE, SHOP_DESIGN } from '@/features/pod/lib/design-check';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { toUploadJpeg } from '@/features/profile/lib/profile-photo';
import { formatDateTime } from '@/lib/dates';
import { OrderService } from '@/services/order-service';
import type { Order } from '@/types/order';

const messageOf = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong. Try again.');

export function DesignChoice({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.block}>
      <Text style={styles.strong}>See the design first?</Text>
      <ChoiceChips
        options={[
          { key: 'no', label: 'Print without asking' },
          { key: 'yes', label: 'Show me the design before printing' },
        ]}
        value={value ? 'yes' : 'no'}
        onChange={(key) => onChange(key === 'yes')}
      />
      {value ? (
        <View style={styles.card}>
          <Text style={styles.strong}>Please reply when the picture comes</Text>
          <Text style={styles.muted}>{DESIGN_RULE}</Text>
        </View>
      ) : null}
    </View>
  );
}

const Picture = ({ url, label }: { url: string; label: string }) => <Image source={{ uri: url }} accessibilityLabel={label} style={styles.picture} resizeMode="contain" />;

/** The picture to approve, on the order and in its notification. */
export function DesignAnswer({ orderId, picture, answerBy, onAnswered }: { orderId: string; picture: { id: string; url: string }; answerBy: string; onAnswered: (order: Order) => void }) {
  const token = useAuthToken();
  const [step, setStep] = useState<'approve' | 'changes' | null>(null);
  const [changes, setChanges] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const send = async (answer: 'approve' | 'changes') => {
    setSending(true);
    setError(null);
    try {
      const next = await OrderService.answerDesign(token, orderId, { answer, pictureId: picture.id, ...(answer === 'changes' ? { changes: changes.trim() } : {}) }, { idempotencyKey: key.current });
      Feedback.success();
      onAnswered(next);
    } catch (err) {
      if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
      Feedback.error();
      setError(messageOf(err));
    } finally {
      setSending(false);
    }
  };
  return (
    <View style={styles.card}>
      <Picture url={picture.url} label="Your design from the shop" />
      <Text style={styles.muted}>{`Reply by ${formatDateTime(answerBy)}. After that the order is cancelled and you don't get a refund.`}</Text>
      {step === 'changes' ? (
        <>
          <InputField label="What should change?" value={changes} onChangeText={setChanges} maxLength={500} multiline placeholder="For example: make the logo bigger" />
          <PrimaryButton label="Send to the shop" onPress={() => void send('changes')} loading={sending} disabled={changes.trim().length < 3} />
          <PrimaryButton label="Back" variant="outline" onPress={() => setStep(null)} disabled={sending} />
        </>
      ) : step === 'approve' ? (
        <>
          <Text style={styles.strong}>Print it like this?</Text>
          <Text style={styles.muted}>{"The design can't be changed after this."}</Text>
          <PrimaryButton label="Yes, print it" onPress={() => void send('approve')} loading={sending} />
          <PrimaryButton label="Back" variant="outline" onPress={() => setStep(null)} disabled={sending} />
        </>
      ) : (
        <>
          <PrimaryButton label="Approve and print" onPress={() => setStep('approve')} />
          <PrimaryButton label="Ask for changes" variant="outline" onPress={() => setStep('changes')} />
        </>
      )}
      {error ? <ErrorBanner message={error} /> : null}
    </View>
  );
}

export function CustomerDesign({ order, onChanged }: { order: Order; onChanged: (order: Order) => void }) {
  const check = order.designCheck;
  if (!check || order.status === 'awaiting_payment' || order.status === 'rejected' || order.status === 'refunded') return null;
  return (
    <View style={styles.block}>
      <Text style={styles.title}>Your design</Text>
      {check.state === 'sent' && order.status === 'accepted' && check.picture && check.answerBy ? (
        <DesignAnswer key={check.picture.id} orderId={order.id} picture={check.picture} answerBy={check.answerBy} onAnswered={onChanged} />
      ) : (
        <View style={styles.card}>
          <Text style={styles.muted}>{CUSTOMER_DESIGN[check.state]}</Text>
          {check.state === 'changes' && check.changes ? <Text style={styles.strong}>{`"${check.changes}"`}</Text> : null}
          {check.picture && check.state !== 'changes' ? <Picture url={check.picture.url} label="Your design" /> : null}
        </View>
      )}
    </View>
  );
}

const SIDE = 1600;
export function ShopDesign<T extends Pick<Order, 'id' | 'status' | 'designCheck'>>({
  order,
  send,
  canSend,
  onChanged,
}: {
  order: T;
  send: (token: string, orderId: string, jpeg: Uint8Array<ArrayBuffer>, idempotencyKey: string) => Promise<T>;
  canSend: boolean;
  onChanged: (order: T) => void;
}) {
  const token = useAuthToken();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const check = order.designCheck;
  if (!check || order.status === 'rejected' || order.status === 'refunded') return null;
  const open = canSend && order.status === 'accepted' && check.state !== 'approved' && check.state !== 'expired';
  const add = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    setSending(true);
    setError(null);
    try {
      const next = await send(token, order.id, await toUploadJpeg(asset, SIDE), key.current);
      Feedback.success();
      onChanged(next);
    } catch (err) {
      Feedback.error();
      setError(messageOf(err));
    } finally {
      key.current = newIdempotencyKey();
      setSending(false);
    }
  };
  return (
    <View style={styles.block}>
      <Text style={styles.title}>Design check</Text>
      <View style={styles.card}>
        <Text style={styles.muted}>{order.status === 'placed' ? 'The customer wants to see the design before you print. Accept the order, then send a picture of it.' : SHOP_DESIGN[check.state]}</Text>
        {check.changes && check.state !== 'approved' ? <Text style={styles.strong}>{`They asked: "${check.changes}"`}</Text> : null}
        {check.state === 'sent' && check.answerBy ? (
          <Text style={styles.muted}>{`They have until ${formatDateTime(check.answerBy)}. After that the order is cancelled, with no payout.`}</Text>
        ) : null}
        {check.picture ? <Picture url={check.picture.url} label="The design you sent" /> : null}
        {open ? <PrimaryButton label={check.round ? 'Send a new picture' : 'Send a picture of the design'} variant={check.state === 'sent' ? 'outline' : 'primary'} onPress={() => void add()} loading={sending} /> : null}
        {error ? <ErrorBanner message={error} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  picture: { width: '100%', height: 280, borderRadius: Radius.md },
  title: { ...Typography.bodyStrong, color: Brand.text, marginTop: Spacing.two },
  strong: { ...Typography.bodyStrong, color: Brand.text },
  muted: { ...Typography.body, color: Brand.textMuted },
});
