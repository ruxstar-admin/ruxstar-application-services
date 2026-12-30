import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { DetailLine } from '@/components/ui/DetailLine';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { StatusTimeline } from '@/components/ui/StatusTimeline';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { TextLink } from '@/components/ui/TextLink';
import { OrderBusiness } from '@/features/pod/components/OrderBusiness';
import { OrderPriceList } from '@/features/pod/components/OrderPriceList';
import { ProblemCard } from '@/features/pod/components/ProblemCard';
import { ShopDesign } from '@/features/pod/components/DesignCheck';
import { choiceLine, filesKept, isClosed, nextSteps, progressOf, quantityLine, SHOP_STATUS_LABEL, STATUS_TONE, statusLabel, stepAction } from '@/features/pod/lib/order';
import { saveFile } from '@/features/pod/lib/save-file';
import { FileRow } from '@/features/pod/components/FileRow';
import { contactSupport } from '@/features/support/lib/support';
import { DeliverySection, type DeliveryDesk } from '@/features/vendor/components/DeliverySection';
import { ReadyDate } from '@/features/vendor/components/ReadyDate';
import { ParcelSheet } from '@/features/vendor/components/Sending';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { pickedText } from '@/features/pod/lib/courier-choice';
import { CourierCard } from '@/features/pod/components/CourierCard';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt, keepIdempotencyKey, newIdempotencyKey, type WriteOptions } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { formatDateTime } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { timeAgo } from '@/lib/time';
import { ShopOrderService } from '@/services/order-service';
import type { Parcel, PrintFile, ShopOrder, ShopStatus, TeamOrder } from '@/types/order';
import type { TeamPermission } from '@/types/team';

/** The owner's `ShopOrderService` or the team's `TeamOrderService`. */
export interface OrderDesk<T extends ShopOrder | TeamOrder> extends DeliveryDesk<T> {
  move: (token: string, orderId: string, status: ShopStatus, reason: string | undefined, options: WriteOptions, parcel?: Parcel) => Promise<T>;
  fileLink: (token: string, orderId: string, fileId: string) => Promise<{ url: string }>;
  refund: (token: string, orderId: string, amount: number, reason: string, options: WriteOptions) => Promise<T>;
  sendDesign: (token: string, orderId: string, jpeg: Uint8Array<ArrayBuffer>, idempotencyKey: string) => Promise<T>;
  delay: (token: string, orderId: string, days: number, reason: string, options: WriteOptions) => Promise<T>;
}

const teamOf = (order: ShopOrder | TeamOrder) => ('placeId' in order ? order : null);

/** A shop order for its owner, or for someone on its team with only what their permissions allow. */
export function ShopOrderDetails<T extends ShopOrder | TeamOrder>({ order, desk, onChanged }: { order: T; desk: OrderDesk<T>; onChanged: (order: T) => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const team = teamOf(order);
  const can = (permission: TeamPermission) => !team || team.permissions.includes(permission);
  const { price } = order;
  const [moving, setMoving] = useState<ShopStatus | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [measuring, setMeasuring] = useState(false);
  const [reason, setReason] = useState('');
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refunding, setRefunding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const keys = useRef<Partial<Record<ShopStatus, string>>>({});
  const refundKey = useRef(new IdempotentAttempt());

  /** Marking it ready asks for the parcel first when a courier may take it. */
  const markReady = async () => {
    if (order.method === 'pickup') return move('ready');
    setMoving('ready');
    setError(null);
    try {
      if ((await desk.deliveryOptions(token, order.id)).askParcel) {
        setMoving(null);
        return setMeasuring(true);
      }
    } catch (err) {
      setMoving(null);
      Feedback.error();
      return setError(err instanceof Error ? err.message : 'Could not update the order. Try again.');
    }
    return move('ready');
  };

  const move = async (status: ShopStatus, parcel?: Parcel) => {
    setMoving(status);
    setError(null);
    keys.current[status] ??= newIdempotencyKey();
    try {
      const next = await desk.move(token, order.id, status, status === 'rejected' ? reason.trim() : undefined, { idempotencyKey: keys.current[status] }, parcel);
      Feedback.success();
      setRejecting(false);
      setMeasuring(false);
      keys.current = {};
      onChanged(next);
    } catch (err) {
      if (!keepIdempotencyKey(err)) delete keys.current[status];
      setError(err instanceof Error ? err.message : 'Could not update the order. Try again.');
      Feedback.error();
    } finally {
      setMoving(null);
    }
  };

  const openFile = async (file: PrintFile) => {
    setError(null);
    try {
      const { url } = await desk.fileLink(token, order.id, file.id);
      await WebBrowser.openBrowserAsync(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the file.');
    }
  };

  const downloadFile = async (file: PrintFile) => {
    setError(null);
    setDownloading(file.id);
    try {
      const { url } = await desk.fileLink(token, order.id, file.id);
      await saveFile(url, file);
    } catch (err) {
      Feedback.error();
      setError(err instanceof ApiError ? err.message : 'Could not download the file. Try again.');
    } finally {
      setDownloading(null);
    }
  };

  const refund = async () => {
    setRefunding(true);
    setError(null);
    try {
      const next = await desk.refund(token, order.id, refundPaise, refundReason.trim(), { idempotencyKey: refundKey.current.keyFor([refundPaise, refundReason.trim()]) });
      Feedback.success();
      refundKey.current.settle();
      setRefundOpen(false);
      setRefundAmount('');
      setRefundReason('');
      onChanged(next);
    } catch (err) {
      refundKey.current.settle(err);
      setError(err instanceof Error ? err.message : 'Could not refund. Try again.');
      setRefundOpen(false);
      Feedback.error();
    } finally {
      setRefunding(false);
    }
  };

  const steps = nextSteps(order).filter((status) => can(status === 'rejected' ? 'orders.reject' : 'orders.move'));
  const closed = isClosed(order.status);
  const kept = filesKept(order, 'shop');
  const { address } = order;
  const refundPaise = Math.round(Number(refundAmount || '0') * 100);
  const refundValid = refundPaise >= 100 && refundPaise <= order.refundable && refundReason.trim().length >= 5;
  const partials = order.refunds.filter((r) => r.kind === 'partial');
  const balance = team ? "the shop's available balance" : 'your available balance';
  const moneyNote =
    price.payoutLeft === null
      ? 'The owner hasn’t let you see what the shop earns.'
      : order.status === 'refunded'
        ? 'Ruxstar refunded the customer in full, so there is no payout for this order.'
        : order.releasedAt
          ? `${money(price.payoutLeft)} is in ${balance}.`
          : order.problem?.status === 'open'
            ? 'Held while Ruxstar looks into the customer’s problem.'
            : order.releaseAt
              ? `Moves to ${balance} on ${formatDateTime(order.releaseAt)}, 48 hours after ${order.method === 'pickup' ? 'pickup' : 'delivery'}.`
              : `Moves to ${balance} 48 hours after it is marked ${order.method === 'pickup' ? 'collected' : 'delivered'}.`;
  const shopMoney =
    price.payoutLeft === null || price.commission === null || price.commissionBps === null
      ? []
      : [
          ...(price.platformFee ? [{ label: 'Platform fee, to Ruxstar', amount: price.platformFee, negative: true }] : []),
          { label: `Ruxstar commission, ${price.commissionBps / 100}%`, amount: price.commission, negative: true },
          ...(price.coupon?.fundedBy === 'ruxstar' && price.discount ? [{ label: 'Coupon, paid by Ruxstar', amount: price.discount }] : []),
          ...partials.map((r) => ({ label: `Refunded: ${r.reason ?? 'partial refund'}`, amount: r.amount, negative: true })),
          { label: team ? 'The shop gets' : 'You get', amount: price.payoutLeft },
        ];

  return (
    <>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text style={styles.title}>{`Order #${order.orderNo}`}</Text>
          <Text style={styles.muted}>{order.paidAt ? `Paid ${timeAgo(order.paidAt)}` : order.productLabel}</Text>
        </View>
        <Badge label={statusLabel(order, SHOP_STATUS_LABEL)} tone={STATUS_TONE[order.status]} />
      </View>
      <OrderBusiness
        label="For your business"
        name={order.shop.name}
        onPress={team ? undefined : () => router.push({ pathname: '/(vendor)/businesses/[id]', params: { id: order.shop.id } })}
      />

      {order.status === 'rejected' ? (
        <View style={styles.news}>
          <Text style={styles.strong}>{team ? 'The shop turned this order down' : 'You turned this order down'}</Text>
          {order.reason ? <Text style={styles.muted}>{order.reason}</Text> : null}
          <Text style={styles.muted}>The customer was refunded in full.</Text>
        </View>
      ) : order.status === 'cancelled' ? (
        <View style={styles.news}>
          <Text style={styles.strong}>{order.reason ? 'Cancelled' : 'The customer cancelled'}</Text>
          {order.reason ? <Text style={styles.muted}>{order.reason}</Text> : null}
          <Text style={styles.muted}>{order.designCheck?.state === 'expired' ? 'Nothing to make, and there is no payout for this order.' : 'They were refunded in full. Nothing to make.'}</Text>
        </View>
      ) : order.status === 'refunded' ? (
        <View style={styles.news}>
          <Text style={styles.strong}>Ruxstar refunded this order</Text>
          {order.reason ? <Text style={styles.muted}>{order.reason}</Text> : null}
        </View>
      ) : order.status === 'placed' && order.acceptBy ? (
        <View style={styles.news}>
          <Text style={styles.strong}>{`Accept by ${formatDateTime(order.acceptBy)}`}</Text>
          <Text style={styles.muted}>After that it is cancelled and the customer is refunded.</Text>
        </View>
      ) : null}
      {order.problem ? (
        <>
          <Text style={styles.section}>Customer reported a problem</Text>
          <ProblemCard problem={order.problem} forShop />
        </>
      ) : null}
      {error ? <ErrorBanner message={error} /> : null}

      {steps.length ? (
        <View style={styles.actions}>
          {steps.map((status) =>
            status === 'rejected' ? (
              <PrimaryButton key={status} label={stepAction(order, status)} variant="outline" onPress={() => setRejecting(true)} disabled={!!moving} />
            ) : (
              <PrimaryButton key={status} label={stepAction(order, status)} onPress={() => (status === 'ready' ? markReady() : move(status))} loading={moving === status} disabled={!!moving && moving !== status} />
            ),
          )}
        </View>
      ) : null}

      <ShopDesign order={order} send={desk.sendDesign} canSend={can('orders.move')} onChanged={onChanged} />
      <ReadyDate order={order} delay={desk.delay} canManage={can('orders.move')} onChanged={onChanged} />
      {pickedText(order, true) ? <Text style={styles.muted}>{pickedText(order, true)}</Text> : null}
      {order.courier && (order.status === 'out_for_delivery' || order.status === 'delivered') ? <CourierCard courier={order.courier} delivered={order.status === 'delivered'} /> : null}
      {order.method !== 'pickup' ? <DeliverySection order={order} desk={desk} canManage={can('orders.move')} onChanged={onChanged} /> : null}

      {!closed ? (
        <>
          <Text style={styles.section}>Progress</Text>
          <StatusTimeline steps={progressOf(order)} />
        </>
      ) : null}

      <Text style={styles.section}>To print</Text>
      <View style={styles.card}>
        <Text style={styles.strong}>{order.productLabel}</Text>
        <Text style={styles.muted}>{[quantityLine(order), choiceLine(order)].filter(Boolean).join(' · ')}</Text>
        {order.note ? <Text style={styles.text}>{`Note: ${order.note}`}</Text> : null}
      </View>
      {order.files.map((file) => (
        <FileRow
          key={file.id}
          file={file}
          onOpen={kept ? () => openFile(file) : undefined}
          onDownload={kept ? () => downloadFile(file) : undefined}
          downloading={downloading === file.id}
        />
      ))}
      {!kept && order.status === 'delivered' ? <Text style={styles.muted}>You can open files for 24 hours after delivery.</Text> : null}

      <Text style={styles.section}>{order.method === 'pickup' ? 'Customer collects' : 'Deliver to'}</Text>
      <View style={styles.card}>
        <Text style={styles.strong}>{address.name}</Text>
        <Text style={styles.muted}>{order.method === 'pickup' ? 'Collecting from your shop. Check the order number before you hand it over.' : [address.line, address.landmark, `${address.city} ${address.pincode}`].filter(Boolean).join(', ')}</Text>
        <Pressable accessibilityRole="button" onPress={() => Linking.openURL(`tel:+91${address.phone}`)} style={styles.call} hitSlop={6}>
          <Ionicons name="call-outline" size={16} color={Brand.primarySoft} />
          <Text style={styles.link}>{address.phone}</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>Money</Text>
      <View style={styles.card}>
        <OrderPriceList price={price} pricing={order.pricing} after={shopMoney} />
        <Text style={styles.faint}>{moneyNote}</Text>
        {order.refundable >= 100 ? <TextLink label="Refund part of this order" onPress={() => setRefundOpen(true)} /> : null}
      </View>

      {!team && order.paidAt ? (
        <>
          <Text style={styles.section}>Payment</Text>
          <View style={styles.payment}>
            <DetailLine label="Paid by" value={address.name} />
            <DetailLine label="Paid on" value={formatDateTime(order.paidAt)} />
            {order.paymentId ? <DetailLine label="Payment ID" value={order.paymentId} copyable /> : null}
            <PrimaryButton label="View in Payments" variant="outline" onPress={() => router.push('/(vendor)/(tabs)/payments')} />
          </View>
        </>
      ) : null}

      {!team ? (
        <View style={styles.help}>
          <TextLink
            muted
            label="Get help with this order"
            onPress={() => router.push(contactSupport('orders', { type: 'order', id: order.id, label: `Order #${order.orderNo}` }))}
          />
        </View>
      ) : null}

      <BottomSheet visible={refundOpen} onClose={() => setRefundOpen(false)} title="Refund part of this order">
        <Text style={styles.muted}>{`It comes out of ${team ? "the shop's" : 'your'} share, up to ${money(order.refundable)}. The customer sees your reason and the order carries on.`}</Text>
        <InputField
          label="Amount in rupees"
          value={refundAmount}
          onChangeText={(text) => setRefundAmount(text.replace(/[^0-9.]/g, '').replace(/(\.\d{0,2}).*$/, '$1'))}
          keyboardType="decimal-pad"
          placeholder="250"
          error={refundPaise > order.refundable ? `At most ${money(order.refundable)}.` : undefined}
        />
        <InputField label="Reason" value={refundReason} onChangeText={setRefundReason} maxLength={300} multiline placeholder="For example: 2 of the 12 shirts couldn't be printed" />
        <PrimaryButton label={refundPaise >= 100 ? `Refund ${money(refundPaise)}` : 'Refund'} onPress={refund} loading={refunding} disabled={!refundValid} />
        <PrimaryButton label="Cancel" variant="outline" onPress={() => setRefundOpen(false)} disabled={refunding} />
      </BottomSheet>

      <ParcelSheet
        visible={measuring}
        busy={moving === 'ready'}
        submit="Mark ready"
        skip={{ label: 'Mark ready without it', onSkip: () => void move('ready') }}
        failure={error}
        onSubmit={(parcel) => void move('ready', parcel)}
        onClose={() => setMeasuring(false)}
      />
      <BottomSheet visible={rejecting} onClose={() => setRejecting(false)} title="Turn down this order?">
        <Text style={styles.muted}>{`The customer gets ${money(order.price.total)} back and sees your reason.`}</Text>
        <InputField label="Reason" value={reason} onChangeText={setReason} maxLength={300} multiline placeholder="For example: out of XXL white shirts" />
        <PrimaryButton label="Turn down and refund" onPress={() => move('rejected')} loading={moving === 'rejected'} disabled={reason.trim().length < 5} />
        <PrimaryButton label="Keep the order" variant="outline" onPress={() => setRejecting(false)} disabled={moving === 'rejected'} />
      </BottomSheet>
    </>
  );
}

/** One paid order to a vendor's shop: what to make, where it goes, what they earn, and the next step. */
export function ShopOrderScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload, setData } = useAsyncResource(() => ShopOrderService.get(token, id));

  return (
    <ScreenContainer title="Order">
      <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={4}>
        {data ? <ShopOrderDetails order={data} desk={ShopOrderService} onChanged={setData} /> : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { ...Typography.title, color: Brand.text },
  strong: { ...Typography.bodyStrong, color: Brand.text },
  text: { ...Typography.body, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
  faint: { ...Typography.caption, fontSize: 12, color: Brand.textFaint, marginTop: Spacing.two },
  section: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.four, marginBottom: Spacing.one },
  card: { gap: Spacing.one, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  payment: { gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  news: { gap: Spacing.one, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surfaceAlt, marginTop: Spacing.two },
  actions: { gap: Spacing.two, marginTop: Spacing.three },
  call: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, marginTop: Spacing.one },
  link: { ...Typography.bodyStrong, fontSize: 14, color: Brand.primarySoft },
  help: { alignItems: 'center', marginTop: Spacing.four },
});
