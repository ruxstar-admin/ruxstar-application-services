import { useState } from 'react';
import { Text, View } from 'react-native';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { TextLink } from '@/components/ui/TextLink';
import { occupancyText } from '@/features/stays/lib/complaints';
import { dayShort } from '@/features/stays/lib/stays';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { istDayKey } from '@/lib/booking/days';
import { addDays } from '@/lib/dates';
import { AdminService } from '@/services/admin-service';
import { Card, consoleStyles, errorText } from './parts';

/** Seven days of slots: booked, closed by the ground, who arrived. */
export function GroundOccupancy({ groundId }: { groundId: string }) {
  const token = useAuthToken();
  const [from, setFrom] = useState(() => istDayKey(Date.now()));
  const { data, error, reload } = useAsyncResource(() => AdminService.occupancy(token, groundId, from), `${groundId}|${from}`);
  return (
    <Card>
      <Text style={consoleStyles.muted}>{`Occupancy · ${dayShort(from)} to ${dayShort(addDays(from, 6))}`}</Text>
      {error ? <ErrorBanner message={errorText(error)} onRetry={reload} /> : null}
      {!error && data?.from !== from ? <Text style={consoleStyles.muted}>Loading…</Text> : null}
      {data?.from === from
        ? data.days.map((d) => (
            <View key={d.date} style={{ paddingVertical: 4 }}>
              <Text style={consoleStyles.body}>{dayShort(d.date)}</Text>
              <Text style={consoleStyles.muted}>
                {[occupancyText(d), d.blocked ? `${d.blocked} closed by the ground` : null, d.arrived ? `${d.arrived} arrived` : null, d.noShow ? `${d.noShow} didn’t come` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          ))
        : null}
      <View style={{ flexDirection: 'row', gap: 24 }}>
        <TextLink label="Week before" onPress={() => setFrom(addDays(from, -7))} />
        <TextLink label="Week after" onPress={() => setFrom(addDays(from, 7))} />
      </View>
    </Card>
  );
}
