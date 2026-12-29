import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Spacing } from '@/constants/theme';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { AdminService } from '@/services/admin-service';
import type { CourierOffer, DeliveryKind } from '@/types/admin';
import type { Parcel } from '@/types/order';
import { bookText, offerLine, offerTags, PRICES_NOTE } from '../lib/deliveries';
import { Card, Note, Row } from './parts';

interface CourierPricesProps {
  kind: DeliveryKind;
  id: string;
  parcel?: Parcel;
  busy: boolean;
  onBook: (offer: CourierOffer) => void;
}

/** Each courier's price for the parcel now, best first; the team picks one and books it. Same as the website. */
export function CourierPrices({ kind, id, parcel, busy, onBook }: CourierPricesProps) {
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(() => AdminService.courierPrices(token, kind, id, parcel), id);
  const [picked, setPicked] = useState<number | null>(null);
  const chosen = data?.offers.find((o) => (picked === null ? o.affordable : o.id === picked));
  return (
    <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={3}>
      {data ? (
        <View style={styles.list}>
          <Note>{`${PRICES_NOTE} The charge comes out of the shop’s share, which can cover up to ${money(data.left)}.`}</Note>
          {data.offers.map((o) => (
            <Card key={o.id}>
              <Row
                name={o.name}
                title={`${o.name} · ${money(o.charge)}`}
                subtitle={offerLine(o)}
                lines={4}
                right={o.id === chosen?.id ? <Badge label="Picked" tone="accent" /> : undefined}
                onPress={o.affordable && !busy ? () => setPicked(o.id) : undefined}
              />
              {offerTags(o).length ? (
                <View style={styles.tags}>
                  {offerTags(o).map((t) => (
                    <Badge key={t} label={t} />
                  ))}
                </View>
              ) : null}
            </Card>
          ))}
          <PrimaryButton label={chosen ? bookText(chosen) : 'Pick a courier'} disabled={!chosen} loading={busy} onPress={() => chosen && onBook(chosen)} />
        </View>
      ) : null}
    </AsyncBoundary>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
