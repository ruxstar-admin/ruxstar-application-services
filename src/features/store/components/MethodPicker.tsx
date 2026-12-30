import { PickCard, Section } from '@/features/coaching/components/Parts';
import type { StoreDetail, StoreMethod } from '@/types/store';
import { areaText, deliveryFeeText } from '../lib/store';

/** Delivery or pickup, whichever the store offers, with the fee and area or where to collect. */
export function MethodPicker({ store, method, onChange, place }: { store: StoreDetail; method: StoreMethod; onChange: (m: StoreMethod) => void; place: string }) {
  const { setup } = store;
  return (
    <>
      <Section title="How you get it" />
      {setup.delivery ? (
        <PickCard
          title="Delivery"
          lines={[`${deliveryFeeText(setup.deliveryFee)} · ${areaText(setup, store.city)}`, `The ${place}’s team or a Ruxstar partner brings it.`]}
          picked={method === 'delivery'}
          onPress={() => onChange('delivery')}
        />
      ) : null}
      {setup.pickup ? <PickCard title={`Pick up from the ${place}`} lines={[`Free · ${store.address}`]} picked={method === 'pickup'} onPress={() => onChange('pickup')} /> : null}
    </>
  );
}
