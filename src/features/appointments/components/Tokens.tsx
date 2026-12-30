import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { appointmentsOf } from '@/services/appointment-service';
import type { ApptModule, MyToken, PlaceQueue } from '@/types/appointments';
import { WORDS } from '../lib/appointments';
import { EMERGENCY_TEXT, QUEUE_REFRESH_MS, headText, myTokenText } from '../lib/queue';

/** Runs `load` now, every 20 seconds, and when you come back to the screen. */
export function useLive(load: () => void) {
  useEffect(() => {
    load();
    const tick = setInterval(load, QUEUE_REFRESH_MS);
    return () => clearInterval(tick);
  }, [load]);
  useRefetchOnFocus(load);
}

function TokenCard({ module, item, showPlace, onChange }: { module: ApptModule; item: MyToken; showPlace?: boolean; onChange: () => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const giveUp = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await withActionKey(`${module}-token-cancel`, item.id, (idempotencyKey) => appointmentsOf(module).cancelToken(token, item.id, { idempotencyKey }));
      Feedback.success();
      onChange();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[styles.card, styles.mine]} accessibilityLiveRegion="polite">
      <Text style={styles.number}>{`Your token: ${item.number}`}</Text>
      {showPlace ? (
        <TextLink
          label={`${item.staff.name} at ${item.place.name}`}
          onPress={() => router.push({ pathname: '/(customer)/appointments/[module]/[id]', params: { module, id: item.place.id } })}
        />
      ) : (
        <Text style={styles.small}>{`With ${item.staff.name}`}</Text>
      )}
      <Text style={styles.text}>{myTokenText(item)}</Text>
      <Text style={styles.small}>{item.current ? `Now seeing ${item.current}` : 'Nobody called yet'}</Text>
      {item.paused ? <Text style={styles.small}>{`On hold: ${item.paused}`}</Text> : null}
      {failure ? <Notice tone="error" text={failure} /> : null}
      {item.status !== 'called' ? <TextLink muted label="Give up this token" onPress={() => !busy && void giveUp()} /> : null}
    </View>
  );
}

/** Your tokens for today, on your appointments. Nothing when you have none. */
export function MyTokens({ module }: { module: ApptModule }) {
  const token = useAuthToken();
  const [tokens, setTokens] = useState<MyToken[]>([]);
  const load = useCallback(() => void appointmentsOf(module).tokens(token).then(setTokens, () => undefined), [module, token]);
  useLive(load);
  return tokens.map((t) => <TokenCard key={t.id} module={module} item={t} showPlace onChange={load} />);
}

/** Today's queues at a place, and taking a token. Shown when the place gives tokens online or has a queue going. Same as the website. */
export function TokenBox({ module, placeId, own }: { module: ApptModule; placeId: string; own: boolean }) {
  const token = useAuthToken();
  const words = WORDS[module];
  const [queue, setQueue] = useState<PlaceQueue | null>(null);
  const [mine, setMine] = useState<MyToken[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const load = useCallback(() => {
    void appointmentsOf(module).queue(token, placeId).then(setQueue, () => undefined);
    void appointmentsOf(module).tokens(token).then((all) => setMine(all.filter((t) => t.place.id === placeId)), () => undefined);
  }, [module, placeId, token]);
  useLive(load);

  if (!queue || (!queue.online && !mine.length && queue.queues.every((q) => !q.waiting && !q.current))) return null;
  const take = async (staffId: string) => {
    setBusy(staffId);
    setFailure(null);
    try {
      await withActionKey(`${module}-token`, { placeId, staffId }, (idempotencyKey) => appointmentsOf(module).takeToken(token, placeId, staffId, { idempotencyKey }));
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(null);
      load();
    }
  };
  return (
    <>
      <Section title="Today’s tokens" />
      {mine.map((t) => (
        <TokenCard key={t.id} module={module} item={t} onChange={load} />
      ))}
      {queue.queues.map((q) => (
        <View key={q.staff.id} style={styles.card}>
          <Text style={styles.name}>{q.staff.name}</Text>
          <Text style={styles.small}>{headText(q)}</Text>
          {q.paused ? <Text style={styles.small}>{`On hold: ${q.paused}`}</Text> : null}
          {own || mine.some((t) => t.staff.id === q.staff.id) ? null : q.canTake ? (
            <PrimaryButton label="Take a token" variant="outline" loading={busy === q.staff.id} disabled={busy !== null} onPress={() => void take(q.staff.id)} />
          ) : (
            <Text style={styles.small}>{q.whyNot}</Text>
          )}
        </View>
      ))}
      {failure ? <Notice tone="error" text={failure} /> : null}
      <Text style={styles.small}>{`Tokens are free and for today only. Pay at the ${words.place}. Waiting times are rough.`}</Text>
      {module === 'clinic' ? <Notice tone="warning" text={EMERGENCY_TEXT} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.one, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  mine: { borderColor: Brand.primarySoft },
  number: { ...Typography.title, color: Brand.text },
  name: { ...Typography.bodyStrong, fontSize: 16, color: Brand.text },
  text: { ...Typography.body, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
});
