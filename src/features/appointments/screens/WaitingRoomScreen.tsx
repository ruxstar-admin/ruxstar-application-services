import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { appointmentsOf } from '@/services/appointment-service';
import type { ApptModule, PlaceQueue } from '@/types/appointments';
import { useLive } from '../components/Tokens';

/** A tablet for the waiting room: the number each person is seeing. Numbers only, never names of customers. */
export function WaitingRoomScreen({ module }: { module: ApptModule }) {
  useKeepAwake();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [queue, setQueue] = useState<PlaceQueue | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(
    () =>
      void appointmentsOf(module)
        .queue(token, id)
        .then(
          (q) => {
            setQueue(q);
            setFailed(false);
          },
          () => setFailed(true),
        ),
    [module, token, id],
  );
  useLive(load);
  return (
    <ScreenContainer title={queue?.place.name ?? 'Today’s tokens'}>
      {failed ? <Text style={styles.note}>{queue ? 'Offline. These numbers may be old.' : 'This queue can’t be shown right now.'}</Text> : null}
      {queue?.queues.map((q) => (
        <View key={q.staff.id} style={styles.card}>
          <Text style={styles.staff}>{q.staff.name}</Text>
          <Text style={styles.note}>Now seeing</Text>
          <Text style={styles.number}>{q.current ?? '–'}</Text>
          <Text style={styles.note}>{q.paused ? `On hold: ${q.paused}` : `${q.waiting} waiting`}</Text>
        </View>
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: Spacing.one, padding: Spacing.four, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  staff: { ...Typography.title, color: Brand.text, textAlign: 'center' },
  number: { ...Typography.title, fontSize: 96, lineHeight: 110, color: Brand.text },
  note: { ...Typography.body, color: Brand.textMuted, textAlign: 'center' },
});
