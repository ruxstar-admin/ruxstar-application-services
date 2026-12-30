import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { StatusTimeline } from '@/components/ui/StatusTimeline';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Card, Divider, Notice, PriceLine, Section } from '@/features/coaching/components/Parts';
import { discountLine } from '@/features/coupons/lib/coupons';
import { timeText } from '@/features/events/lib/events';
import { errorText } from '@/features/events/lib/messages';
import { OrderInvoices } from '@/features/invoices/components/OrderInvoices';
import { RiderCard } from '@/features/pod/components/RiderCard';
import { RateDeliveryCard } from '@/features/reviews/components/RateDeliveryCard';
import { RateOrderCard } from '@/features/reviews/components/RateOrderCard';
import { mapsUrl } from '@/features/turf/lib/turf';
import { DeliveryHelp } from '@/features/support/components/DeliveryHelp';
import { contactSupport, deliveryActive } from '@/features/support/lib/support';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { CourierCard } from '@/features/pod/components/CourierCard';
import { ReturnPhotos } from '@/features/store/components/ReturnPhotos';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { formatDateTime } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { storeApi } from '@/services/store-service';
import type { StoreModule, StoreOrder } from '@/types/store';
import { CartLines } from '../components/CartLines';
import { ReturnSheet, type ReturnAsk } from '../components/ReturnSheet';
import { openStoreCheckout, storeReturn } from '../lib/checkout';
import { lineRefunds, sentence, slotText } from '../lib/grocery';
import { STORE_PATHS, STORE_WORDS } from '../lib/module';
import { orderTimeline, returnReasonLabel, returnWindowText, statusOf } from '../lib/store';
import { PendingPayment, useWhilePending } from '@/components/ui/PendingPayment';

const POLL_MS = 8000;

const finished = (o: StoreOrder) => (o.status === 'delivered' || o.status === 'cancelled') && (!o.return || o.return.status === 'refunded' || o.return.status === 'rejected');

function ReturnCard({ order, place, module }: { order: StoreOrder; place: string; module: StoreModule }) {
  const r = order.return!;
  const head =
    r.status === 'requested'
      ? 'You asked for a return'
      : r.status === 'approved'
        ? `The ${place} accepted your return`
        : r.status === 'rejected'
          ? `The ${place} turned down your return`
          : 'Return refunded';
  const next =
    r.status === 'requested'
      ? `The ${place} is looking at it. Ruxstar steps in if it takes too long.`
      : r.status === 'approved'
        ? order.method === 'pickup'
          ? `Take the items back to the ${place}. You get the money once they reach it.`
          : `Keep the items ready. You get the money once they reach the ${place}.`
        : r.status === 'rejected'
          ? 'Not right? Contact Ruxstar support from Help and we’ll look into it.'
          : 'Banks take up to 7 days to show it.';
  return (
    <Card>
      <Text style={styles.strong}>{head}</Text>
      <Text style={styles.muted}>{`${returnReasonLabel(r.reason)} · ${r.tripPaidBy === 'shop' ? `the ${place} pays the trip back` : r.tripFee ? `${money(r.tripFee)} trip fee off` : 'no trip fee'}`}</Text>
      {r.note ? <Text style={styles.text}>{r.note}</Text> : null}
      <ReturnPhotos module={module} orderId={order.id} viewer="customer" status={r.status} />
      <Text style={styles.text}>{`${money(r.amount)} ${r.status === 'refunded' ? 'refunded' : 'to come back'}`}</Text>
      {r.decision?.note ? <Notice tone={r.status === 'rejected' ? 'warning' : 'info'} text={`${r.decision.by === 'staff' ? 'Ruxstar' : `The ${place}`}: ${r.decision.note}`} /> : null}
      <Text style={styles.muted}>{next}</Text>
    </Card>
  );
}

type Sheet = 'cancel' | 'return' | null;

interface OrderViewProps {
  order: StoreOrder;
  module: StoreModule;
  reload: () => void;
  setOrder: (o: StoreOrder) => void;
  openPay: boolean;
  fresh: boolean;
}

function OrderView({ order, module, reload, setOrder, openPay, fresh }: OrderViewProps) {
  const router = useRouter();
  const token = useAuthToken();
  const api = storeApi(module);
  const words = STORE_WORDS[module];
  const [now] = useState(Date.now);
  const [paying, setPaying] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [sheetFailure, setSheetFailure] = useState<string | null>(null);
  const opened = useRef(false);
  const status = statusOf(order, words.place);
  const unpaid = order.status === 'awaiting_payment';
  const pending = unpaid && !!order.paymentPending;
  useWhilePending(pending, reload);
  const cancelled = order.status === 'cancelled';
  const pickup = order.method === 'pickup';
  const slot = slotText(order.slot, now);
  const missing = lineRefunds(order);

  const pay = useCallback(async () => {
    setPaying(true);
    setFailure(null);
    try {
      const { checkoutUrl } = await storeApi(module).pay(token, order.id, storeReturn(module));
      await openStoreCheckout(checkoutUrl, module);
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setPaying(false);
      reload();
    }
  }, [token, order.id, reload, module]);

  useEffect(() => {
    if (openPay && unpaid && !pending && !opened.current) {
      opened.current = true;
      void pay();
    }
  }, [openPay, unpaid, pending, pay]);

  const run = async (action: () => Promise<StoreOrder>) => {
    setBusy(true);
    setSheetFailure(null);
    try {
      setOrder(await action());
      Feedback.success();
      setSheet(null);
    } catch (err) {
      Feedback.error();
      if (sheet === 'cancel') {
        setSheet(null);
        setFailure(errorText(err));
      } else setSheetFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const askReturn = (ask: ReturnAsk) => void run(() => withActionKey('store-return-request', { id: order.id, ask }, (idempotencyKey) => api.requestReturn(token, order.id, ask, { idempotencyKey })));

  const full = order.refunds.find((r) => r.kind === 'full');
  const windowLine = order.canReturn ? returnWindowText(order.returnUntil, now) : null;
  const footer = pending ? null : unpaid ? <PrimaryButton label={`Pay ${money(order.price.total)}`} loading={paying} onPress={pay} /> : null;
  const lines = order.lines.map((l) => ({ ...l, price: l.unitPrice, stock: l.quantity }));
  const back = order.price.total - order.refunded;

  return (
    <ScreenContainer title="Your order" footer={footer}>
      {fresh && !unpaid && !cancelled ? (
        <View style={styles.yay}>
          <Ionicons name="checkmark-circle" size={22} color={Brand.success} />
          <Text style={styles.yayText}>{`Order placed! ${order.business.name} has it now.`}</Text>
        </View>
      ) : null}

      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title} accessibilityRole="link" onPress={() => router.push({ pathname: STORE_PATHS[module].store, params: { id: order.business.id } })}>
            {order.business.name}
          </Text>
          <Text style={styles.muted}>{`Order #${order.orderNo} · ${pickup ? 'Pickup' : 'Delivery'}`}</Text>
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>

      {pending ? <PendingPayment /> : null}
      {unpaid && !pending && order.payBy ? <Notice tone="warning" text={`Pay by ${timeText(order.payBy)} or the order is cancelled.`} /> : null}
      {order.status === 'paid' && order.acceptBy ? <Notice text={`The ${words.place} accepts it by ${formatDateTime(order.acceptBy)}, or you get everything back.`} /> : null}
      {cancelled ? (
        <Notice
          text={
            order.cancellation
              ? `Cancelled by ${order.cancellation.by === 'customer' ? 'you' : order.cancellation.by === 'staff' || order.cancellation.by === 'system' ? 'Ruxstar' : `the ${words.place}`}: ${order.cancellation.reason}`
              : 'Cancelled.'
          }
        />
      ) : null}
      {full ? (
        <Notice tone="success" text={full.status === 'done' ? `${money(full.amount)} refunded to how you paid. Banks take up to 7 days to show it.` : `Refunding ${money(full.amount)}…`} />
      ) : null}
      {slot && !cancelled ? (
        <Card>
          <Text style={styles.muted}>Delivery time</Text>
          <Text style={styles.strong}>{slot}</Text>
        </Card>
      ) : null}
      {missing.map((r) => (
        <Notice
          key={`${r.at}:${r.lineIds?.join(',')}`}
          tone="warning"
          text={`${sentence(r.reason ?? `Not available: ${r.titles.join(', ') || 'some items'}`)} ${r.status === 'done' ? `${money(r.amount)} refunded to how you paid.` : `Refunding ${money(r.amount)}…`}`}
        />
      ))}

      {!cancelled && !unpaid ? (
        <>
          <Section title="Progress" />
          <StatusTimeline steps={orderTimeline(order, words.place)} />
        </>
      ) : null}

      {order.courier && (order.status === 'out_for_delivery' || order.status === 'delivered') ? <CourierCard courier={order.courier} delivered={order.status === 'delivered'} /> : null}
      {order.delivery && !order.courier ? <RiderCard delivery={order.delivery} code={order.delivery.dropCode} /> : null}
      {!pickup && !order.delivery && !order.courier && order.status === 'out_for_delivery' ? <Notice text={`The ${words.place}’s own team is bringing it.`} /> : null}

      {order.return ? <ReturnCard order={order} place={words.place} module={module} /> : null}
      {order.canReturn ? (
        <Card>
          <Text style={styles.strong}>Something not right?</Text>
          <Text style={styles.muted}>{[windowLine, order.returnRule].filter(Boolean).join('. ')}</Text>
          <PrimaryButton
            label="Return items"
            variant="outline"
            onPress={() => {
              setSheetFailure(null);
              setSheet('return');
            }}
          />
        </Card>
      ) : null}

      {!order.canReturn && order.whyNoReturn ? (
        <Card>
          <Text style={styles.strong}>This order can’t be returned</Text>
          <Text style={styles.muted}>{order.whyNoReturn}</Text>
          <TextLink
            label="Arrived damaged or wrong? Tell Ruxstar support"
            onPress={() => router.push(contactSupport('refunds', { type: 'payment', id: order.id, label: `Order #${order.orderNo}` }))}
          />
        </Card>
      ) : null}

      <Section title="Items" />
      <CartLines lines={lines} />

      {pickup && order.pickupAt ? (
        <>
          <Section title="Pick up from" />
          <Text style={styles.text}>{order.pickupAt.address}</Text>
          <View style={styles.links}>
            <TextLink label="Get directions" onPress={() => Linking.openURL(mapsUrl({ address: order.pickupAt!.address, city: '', point: order.pickupAt!.point }))} />
            {order.pickupAt.phone ? <TextLink label={`Call the ${words.place}`} onPress={() => Linking.openURL(`tel:${order.pickupAt!.phone}`)} /> : null}
          </View>
          <Text style={styles.muted}>{`Show order #${order.orderNo} when you collect it.`}</Text>
        </>
      ) : null}
      {order.address ? (
        <>
          <Section title="Deliver to" />
          <Text style={styles.text}>{`${order.address.name} · ${order.address.phone}`}</Text>
          <Text style={styles.muted}>{[order.address.line, order.address.landmark, `${order.address.city} ${order.address.pincode}`].filter(Boolean).join(', ')}</Text>
        </>
      ) : null}
      {order.note ? <Notice text={`Your note: ${order.note}`} /> : null}

      <Card>
        <PriceLine label="Items" amount={order.price.items} />
        {!pickup ? <PriceLine label={order.price.deliveryKm !== null ? `Delivery (${order.price.deliveryKm} km)` : 'Delivery'} amount={order.price.delivery} /> : null}
        {order.price.platformFee ? <PriceLine label="Platform fee" amount={order.price.platformFee} /> : null}
        {order.price.discount ? <PriceLine label={discountLine(order.price.discount, order.coupon, words.Place)} amount={order.price.discount} minus /> : null}
        <Divider />
        <PriceLine label={unpaid ? 'To pay' : 'Paid'} amount={order.price.total} strong />
        {order.refunded ? <PriceLine label="Refunded" amount={order.refunded} minus /> : null}
      </Card>
      {!order.return && !cancelled ? <Text style={styles.small}>{order.returnRule}</Text> : null}
      <OrderInvoices refs={order.invoices} paymentOf={order.id} />

      {deliveryActive(order) ? <DeliveryHelp type="payment" id={order.id} orderNo={order.orderNo} /> : null}

      {order.canCancel ? (
        <TextLink
          muted
          label={unpaid ? 'Cancel order' : `Cancel and get ${money(back)} back`}
          onPress={() => {
            setSheetFailure(null);
            setSheet('cancel');
          }}
        />
      ) : null}

      <RateDeliveryCard order={order} save={(body) => api.rateDelivery(token, order.id, body)} onSaved={setOrder} />
      {order.reviewable
        .filter((p) => p.canReview)
        .map((p) => (
          <RateOrderCard
            key={p.productId}
            order={{
              id: order.id,
              name: p.title,
              reviewUntil: p.reviewUntil,
              api: api.productReview(p.productId),
              noun: 'product',
              ask: `Rate ${p.title}`,
              placeholder: module === 'grocery' ? 'Freshness, quality, how it was packed' : 'Quality, fit, how it matched the photo',
            }}
          />
        ))}
      {failure ? <ErrorBanner message={failure} onRetry={reload} /> : null}

      <ConfirmSheet
        visible={sheet === 'cancel'}
        title="Cancel this order?"
        message={unpaid ? 'Nothing has been paid, so nothing is charged.' : `${money(back)} goes back to how you paid.`}
        confirmLabel="Cancel order"
        loading={busy}
        onConfirm={() => void run(() => withActionKey('store-cancel', order.id, (idempotencyKey) => api.cancel(token, order.id, undefined, { idempotencyKey })))}
        onCancel={() => setSheet(null)}
      />
      {order.canReturn ? (
        <ReturnSheet order={order} visible={sheet === 'return'} busy={busy} failure={sheetFailure} onCancel={() => setSheet(null)} onConfirm={askReturn} place={words.place} />
      ) : null}
    </ScreenContainer>
  );
}

/**
 * One shop or grocery order: paying, the delivery slot, the timeline, the rider, pickup, lines the store didn't have and
 * their refunds, cancelling, returns, invoices and a review for each product.
 */
export function StoreOrderScreen({ module = 'shop' }: { module?: StoreModule }) {
  const token = useAuthToken();
  const { id, pay, fresh } = useLocalSearchParams<{ id: string; pay?: string; fresh?: string }>();
  const { data, loading, error, reload, setData } = useAsyncResource(() => storeApi(module).order(token, id), id);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  const done = data ? finished(data) : true;
  useEffect(() => {
    if (done) return;
    const timer = setInterval(reload, POLL_MS);
    return () => clearInterval(timer);
  }, [done, reload]);

  return data ? (
    <OrderView order={data} module={module} reload={reload} setOrder={setData} openPay={pay === '1'} fresh={fresh === '1' || pay === '1'} />
  ) : (
    <ScreenContainer title="Your order">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={4}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  yay: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center', padding: Spacing.three, borderRadius: Radius.md, backgroundColor: 'rgba(52,199,89,0.12)' },
  yayText: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text, flex: 1 },
  head: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  headText: { flex: 1, gap: 2 },
  title: { ...Typography.heading, color: Brand.text },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  text: { ...Typography.body, fontSize: 15, color: Brand.text },
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  links: { flexDirection: 'row', gap: Spacing.four },
});
