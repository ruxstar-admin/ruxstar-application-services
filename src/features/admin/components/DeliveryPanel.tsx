import { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Spacing } from '@/constants/theme';
import { dueText, failedText, sendingText } from '@/features/pod/lib/sending';
import { ParcelSheet } from '@/features/vendor/components/Sending';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt } from '@/lib/api-client';
import { formatDateTime } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { AdminService } from '@/services/admin-service';
import { useAuthStore } from '@/stores/auth-store';
import type { CourierSlip, DeliveryAct, DeliveryKind, StaffDeliveryDetail } from '@/types/admin';
import { useCan } from '../access';
import { cancelText, canStop, courierHasIt, LATE_TEXT, orderStatusText, proofText, ratingText, slipProblem, triesText, tripStatusText, tripWho } from '../lib/deliveries';
import type { Parcel } from '@/types/order';
import { CourierClaims } from './CourierClaims';
import { CourierPrices } from './CourierPrices';
import { Fact, Facts, Note, ReasonSheet, errorText } from './parts';

const DONE: Record<DeliveryAct['do'], string> = {
  claim: 'Claim saved.',
  'claim-close': 'Claim closed.',
  'courier-attempt': 'Done. The courier and the shop have been told.',
  assign: 'Sent. The shop and the customer have been told.',
  stop: 'Trip stopped. The rider and the shop have been told.',
  'ask-shop': 'The shop has been asked to deliver it.',
  courier: 'Saved. The shop and the customer can see the tracking number.',
  'courier-delivered': 'Marked delivered. The shop and the customer have been told.',
  'courier-back': 'Taken back. Send it another way now.',
  automatic: 'Started. It goes to whoever can take it first.',
  'courier-book': 'Courier booked. The shop has been told to print the label.',
  'courier-cancel': "Courier cancelled. The charge is back in the shop's share.",
  handle: 'Saved. The rest of the team can see it.',
};

/** The courier company, tracking number and link, for a parcel the team booked itself. */
function CourierForm({ start, busy, onSubmit }: { start: StaffDeliveryDetail['courier']; busy: boolean; onSubmit: (slip: CourierSlip) => void }) {
  const [slip, setSlip] = useState({ name: start?.name ?? '', reference: start?.reference ?? '', trackingUrl: start?.trackingUrl ?? '' });
  const [problem, setProblem] = useState<string | null>(null);
  const set = (part: Partial<typeof slip>) => {
    setSlip((s) => ({ ...s, ...part }));
    setProblem(null);
  };
  const submit = () => {
    const wrong = slipProblem(slip);
    if (wrong) setProblem(wrong);
    else onSubmit({ name: slip.name.trim(), reference: slip.reference.trim(), trackingUrl: slip.trackingUrl.trim() || null });
  };
  return (
    <>
      <Note>Book the parcel with the courier first. This only records it here: nothing is booked or paid.</Note>
      <InputField label="Courier company" value={slip.name} onChangeText={(name) => set({ name })} maxLength={60} placeholder="For example: Shiprocket, Blue Dart" autoCorrect={false} />
      <InputField label="Tracking number" value={slip.reference} onChangeText={(reference) => set({ reference })} maxLength={40} autoCapitalize="characters" autoCorrect={false} />
      <InputField label="Tracking link (optional)" value={slip.trackingUrl} onChangeText={(trackingUrl) => set({ trackingUrl })} maxLength={500} placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      {problem ? <ErrorBanner message={problem} /> : null}
      <PrimaryButton label={start ? 'Save tracking' : 'Send by courier'} loading={busy} onPress={submit} />
    </>
  );
}

/** One order's trips for the Ruxstar team: who had it, why a trip stopped, and sending it again. */
export function DeliveryPanel({ kind, id, onChanged }: { kind: DeliveryKind; id: string; onChanged?: (after: StaffDeliveryDetail) => void }) {
  const token = useAuthToken();
  const canManage = useCan('orders.manage');
  const { data: d, loading, error, reload, setData } = useAsyncResource(() => AdminService.delivery(token, kind, id), id);
  const [busy, setBusy] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const [form, setForm] = useState<'courier' | 'back' | 'retry' | 'return' | 'parcel' | 'cancel' | 'weigh' | 'prices' | null>(null);
  const [parcel, setParcel] = useState<Parcel>();
  const me = useAuthStore((s) => s.userId);
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const key = useRef(new IdempotentAttempt());

  const act = async (name: string, what: DeliveryAct) => {
    setBusy(name);
    setFailure(null);
    setDone(null);
    try {
      const after = await AdminService.actOnDelivery(token, kind, id, what, key.current.keyFor([id, d?.trip?.id, what]));
      key.current.settle();
      Feedback.success();
      setData(after);
      setStopping(false);
      setForm(null);
      setDone(DONE[what.do]);
      onChanged?.(after);
    } catch (err) {
      Feedback.error();
      key.current.settle(err);
      setStopping(false);
      setForm(null);
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AsyncBoundary loading={loading} error={error} hasData={!!d} onRetry={reload} skeletonRows={2}>
      {d ? (
        <View style={styles.panel}>
          <Facts>
            <Fact label="Order" value={orderStatusText(d.orderStatus)} />
            {d.courier ? <Fact label="Courier" value={`${d.courier.name} · ${d.courier.reference}`} /> : <Fact label="Rider trip" value={tripStatusText(d.trip)} warn={d.trip?.status === 'cancelled'} />}
            {d.courier?.due ? <Fact label="Arrival" value={dueText(d.courier.due)!} /> : null}
            {d.courier?.failed ? <Fact label="Problem" value={failedText(d.courier.failed)!} warn /> : null}
            {d.proof ? <Fact label="Proof of delivery" value={proofText(d.proof.how)} warn={d.proof.how === 'none'} /> : null}
            {d.rating ? <Fact label="Customer’s delivery rating" value={ratingText(d.rating)} warn={d.rating.stars < 3} /> : null}
            <Fact label="Tries" value={triesText(d.partnerTriesLeft)} warn={d.partnerTriesLeft === 0} />
            <Fact label="Looked after by" value={d.handler ? d.handler.name : 'Nobody yet'} />
            {d.late ? <Fact label="Late" value={LATE_TEXT} warn /> : null}
          </Facts>
          {d.trips.map((t) => (
            <Note key={t.id}>{[tripWho(t), cancelText(t) ?? tripStatusText(t), formatDateTime(t.cancel?.at ?? t.timeline[t.timeline.length - 1]!.at)].join(' · ')}</Note>
          ))}
          {d.sending ? <Note>{`${sendingText(d.sending).title}. ${sendingText(d.sending).line}`}</Note> : null}
          <Note>{`Next: ${d.next}`}</Note>
          {done ? <Note>{done}</Note> : null}
          {failure ? <ErrorBanner message={failure} /> : null}
          {d.proof?.url ? <PrimaryButton label="See the photo" variant="outline" onPress={() => Linking.openURL(d.proof!.url!)} /> : null}
          {!canManage ? <Note>This needs the “Refund and settle orders” permission.</Note> : null}
          {canManage && d.options.canAssign ? (
            <>
              <PrimaryButton
                label="Send a Ruxstar partner"
                loading={busy === 'partner'}
                disabled={!d.options.partner.available || busy !== null}
                onPress={() => void act('partner', { do: 'assign', body: { carrier: 'partner' } })}
              />
              {d.options.team
                .filter((t) => t.ready)
                .map((t) => (
                  <PrimaryButton
                    key={t.placeId}
                    label={`Send ${t.name}`}
                    variant="outline"
                    loading={busy === t.placeId}
                    disabled={busy !== null}
                    onPress={() => void act(t.placeId, { do: 'assign', body: { carrier: 'team', placeId: t.placeId } })}
                  />
                ))}
              <PrimaryButton
                label="Send automatically"
                variant="outline"
                loading={busy === 'automatic'}
                disabled={busy !== null}
                onPress={() => (d.hasParcel || kind === 'grocery' ? void act('automatic', { do: 'automatic' }) : setForm('parcel'))}
              />
              {kind !== 'grocery' ? <PrimaryButton label="Compare couriers" variant="outline" disabled={busy !== null} onPress={() => setForm(d.hasParcel || parcel ? 'prices' : 'weigh')} /> : null}
              <PrimaryButton label="Ask the shop to deliver" variant="outline" loading={busy === 'shop'} disabled={busy !== null} onPress={() => void act('shop', { do: 'ask-shop' })} />
              <PrimaryButton label="Send by courier" variant="outline" disabled={busy !== null} onPress={() => setForm('courier')} />
              <Note>
                {d.options.partner.available
                  ? `${d.options.partner.online} partners online. ${money(d.options.partner.pay)} comes out of the shop’s share. The customer pays nothing more.`
                  : (d.options.partner.reason ?? '')}
              </Note>
            </>
          ) : null}
          {canManage && d.attempt ? (
            <>
              {d.attempt.canRetry ? <PrimaryButton label="Ask for another try" disabled={busy !== null} onPress={() => setForm('retry')} /> : null}
              <PrimaryButton label="Send it back" variant="outline" disabled={busy !== null} onPress={() => setForm('return')} />
            </>
          ) : null}
          {canManage && courierHasIt(d) ? (
            <>
              <PrimaryButton label="Mark delivered" loading={busy === 'delivered'} disabled={busy !== null} onPress={() => void act('delivered', { do: 'courier-delivered' })} />
              {!d.sending?.courier ? (
                <>
                  <PrimaryButton label="Change tracking" variant="outline" disabled={busy !== null} onPress={() => setForm('courier')} />
                  <PrimaryButton label="Take it back" variant="outline" disabled={busy !== null} onPress={() => setForm('back')} />
                </>
              ) : null}
            </>
          ) : null}
          {canManage && d.sending?.courier?.canCancel ? <PrimaryButton label="Cancel the courier" variant="outline" disabled={busy !== null} onPress={() => setForm('cancel')} /> : null}
          {canManage ? (
            <PrimaryButton
              label={d.handler && d.handler.id === me ? 'Stop looking after it' : 'I’m looking after this'}
              variant="outline"
              loading={busy === 'handle'}
              disabled={busy !== null}
              onPress={() => void act('handle', { do: 'handle', on: !(d.handler && d.handler.id === me) })}
            />
          ) : null}
          <BottomSheet visible={form === 'courier'} onClose={() => setForm(null)} title="Send by courier">
            <CourierForm start={courierHasIt(d) ? d.courier : null} busy={busy === 'courier'} onSubmit={(body) => void act('courier', { do: 'courier', body })} />
          </BottomSheet>
          <ParcelSheet visible={form === 'parcel'} busy={busy === 'automatic'} submit="Send automatically" onSubmit={(parcel) => void act('automatic', { do: 'automatic', parcel })} onClose={() => setForm(null)} />
          <ParcelSheet
            visible={form === 'weigh'}
            busy={false}
            submit="See prices"
            onSubmit={(next) => {
              setParcel(next);
              setForm('prices');
            }}
            onClose={() => setForm(null)}
          />
          <BottomSheet visible={form === 'prices'} onClose={() => setForm(null)} title="Compare couriers">
            {form === 'prices' ? (
              <CourierPrices
                kind={kind}
                id={id}
                parcel={parcel}
                busy={busy === 'book'}
                onBook={(o) => void act('book', { do: 'courier-book', courierId: o.id, charge: o.charge, ...(parcel ? { parcel } : {}) })}
              />
            ) : null}
          </BottomSheet>
          <CourierClaims d={d} canManage={canManage} busy={busy !== null} act={(what) => act('claim', what)} />
          <ReasonSheet
            visible={form === 'cancel'}
            title="Cancel the courier?"
            message="The shop reads your reason and gets the charge back."
            prompt="Reason"
            placeholder="For example: the customer changed the address."
            confirmLabel="Cancel the courier"
            loading={busy === 'cancel'}
            onConfirm={(reason) => void act('cancel', { do: 'courier-cancel', reason })}
            onCancel={() => setForm(null)}
          />
          <ReasonSheet
            visible={form === 'retry'}
            title="Ask the courier to try again?"
            message="It goes out on the next working day. The courier and the shop read your note."
            prompt="Note"
            placeholder="For example: the customer is home after 5 pm."
            confirmLabel="Ask for another try"
            loading={busy === 'attempt'}
            onConfirm={(reason) => void act('attempt', { do: 'courier-attempt', answer: 'retry', reason })}
            onCancel={() => setForm(null)}
          />
          <ReasonSheet
            visible={form === 'return'}
            title="Send it back to the shop?"
            message="The shop reads your reason and pays the return charge when it arrives."
            prompt="Reason"
            placeholder="For example: the customer doesn’t want it any more."
            confirmLabel="Send it back"
            loading={busy === 'attempt'}
            onConfirm={(reason) => void act('attempt', { do: 'courier-attempt', answer: 'return', reason })}
            onCancel={() => setForm(null)}
          />
          <ReasonSheet
            visible={form === 'back'}
            title="Take it back from the courier?"
            message="The shop reads your reason. Cancel the booking with the courier too."
            prompt="Reason"
            placeholder="For example: the courier couldn’t find the address."
            confirmLabel="Take it back"
            loading={busy === 'back'}
            onConfirm={(reason) => void act('back', { do: 'courier-back', reason })}
            onCancel={() => setForm(null)}
          />
          {canManage && canStop(d.trip) ? <PrimaryButton label="Stop this trip" variant="outline" disabled={busy !== null} onPress={() => setStopping(true)} /> : null}
          <ReasonSheet
            visible={stopping}
            title="Stop this trip?"
            message="The rider and the shop read your reason."
            prompt="Reason"
            placeholder="For example: the rider isn’t answering."
            confirmLabel="Stop the trip"
            loading={busy === 'stop'}
            onConfirm={(reason) => void act('stop', { do: 'stop', reason })}
            onCancel={() => setStopping(false)}
          />
        </View>
      ) : null}
    </AsyncBoundary>
  );
}

const styles = StyleSheet.create({ panel: { gap: Spacing.two } });
