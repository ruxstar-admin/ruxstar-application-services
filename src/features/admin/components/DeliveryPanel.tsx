import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Spacing } from '@/constants/theme';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt } from '@/lib/api-client';
import { formatDateTime } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { AdminService } from '@/services/admin-service';
import type { DeliveryAct, DeliveryKind, StaffDeliveryDetail } from '@/types/admin';
import { useCan } from '../access';
import { cancelText, canStop, orderStatusText, triesText, tripStatusText, tripWho } from '../lib/deliveries';
import { Fact, Facts, Note, ReasonSheet, errorText } from './parts';

const DONE: Record<DeliveryAct['do'], string> = {
  assign: 'Sent. The shop and the customer have been told.',
  stop: 'Trip stopped. The rider and the shop have been told.',
  'ask-shop': 'The shop has been asked to deliver it.',
};

/** One order's trips for the Ruxstar team: who had it, why a trip stopped, and sending it again. */
export function DeliveryPanel({ kind, id, onChanged }: { kind: DeliveryKind; id: string; onChanged?: (after: StaffDeliveryDetail) => void }) {
  const token = useAuthToken();
  const canManage = useCan('orders.manage');
  const { data: d, loading, error, reload, setData } = useAsyncResource(() => AdminService.delivery(token, kind, id), id);
  const [busy, setBusy] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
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
      setDone(DONE[what.do]);
      onChanged?.(after);
    } catch (err) {
      Feedback.error();
      key.current.settle(err);
      setStopping(false);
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
            <Fact label="Rider trip" value={tripStatusText(d.trip)} warn={d.trip?.status === 'cancelled'} />
            <Fact label="Tries" value={triesText(d.partnerTriesLeft)} warn={d.partnerTriesLeft === 0} />
          </Facts>
          {d.trips.map((t) => (
            <Note key={t.id}>{[tripWho(t), cancelText(t) ?? tripStatusText(t), formatDateTime(t.cancel?.at ?? t.timeline[t.timeline.length - 1]!.at)].join(' · ')}</Note>
          ))}
          <Note>{`Next: ${d.next}`}</Note>
          {done ? <Note>{done}</Note> : null}
          {failure ? <ErrorBanner message={failure} /> : null}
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
              <PrimaryButton label="Ask the shop to deliver" variant="outline" loading={busy === 'shop'} disabled={busy !== null} onPress={() => void act('shop', { do: 'ask-shop' })} />
              <Note>
                {d.options.partner.available
                  ? `${d.options.partner.online} partners online. ${money(d.options.partner.pay)} comes out of the shop’s share. The customer pays nothing more.`
                  : (d.options.partner.reason ?? '')}
              </Note>
            </>
          ) : null}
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
