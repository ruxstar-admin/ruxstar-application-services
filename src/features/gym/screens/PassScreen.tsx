import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Skeleton } from '@/components/ui/Skeleton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAwakeWhileFocused } from '@/features/events/hooks/use-awake-while-focused';
import { useFullBrightness } from '@/features/events/hooks/use-full-brightness';
import { QrCode } from '@/features/kyc/components/QrCode';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { ApiError } from '@/lib/api-error';
import { GymService } from '@/services/gym-service';
import type { GymPass } from '@/types/gym';
import { MEMBERSHIP_STATE, passRefreshMs, passSecondsLeft } from '../lib/gym';

const RETRY_MS = 5_000;

type Timer = { current: ReturnType<typeof setTimeout> | null };
const stop = (timer: Timer) => {
  if (timer.current) clearTimeout(timer.current);
  timer.current = null;
};
/** A refusal the member can't fix by waiting: frozen, not started, over, cancelled. */
const refusal = (err: unknown) => err instanceof ApiError && err.status >= 400 && err.status < 500 && err.kind !== 'network' && err.kind !== 'timeout';

/**
 * Today's code, asked for again shortly before it runs out while the screen is in front and the app is open. A refusal
 * (frozen, not started, over) stops asking; a network error tries again soon.
 */
function usePass(token: string, membershipId: string) {
  const [pass, setPass] = useState<GymPass | null>(null);
  const [error, setError] = useState<unknown>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    stop(timer);
    try {
      const next = await GymService.pass(token, membershipId);
      setPass(next);
      setError(null);
      timer.current = setTimeout(() => void load(), passRefreshMs(next));
    } catch (err) {
      setError(err);
      if (refusal(err)) setPass(null);
      else timer.current = setTimeout(() => void load(), RETRY_MS);
    }
  }, [token, membershipId]);

  useFocusEffect(
    useCallback(() => {
      void load();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void load();
        else stop(timer);
      });
      return () => {
        sub.remove();
        stop(timer);
      };
    }, [load]),
  );
  return { pass, error, retry: load };
}

/** Seconds left on the code, ticking. */
function useSecondsLeft(expiresAt: string | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return expiresAt ? passSecondsLeft(expiresAt, now) : 0;
}

/** The member's pass: a QR the desk scans, bright and awake, with a fresh code every minute. */
export function PassScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const membership = useAsyncResource(() => GymService.membership(token, id), id);
  const { pass, error, retry } = usePass(token, id);
  const seconds = useSecondsLeft(pass?.expiresAt);
  const showing = !!pass && seconds > 0;
  useFullBrightness(showing);
  useAwakeWhileFocused('gym-pass');

  const m = membership.data;
  const size = Math.min(width - Spacing.three * 4, 340);
  const refused = refusal(error);

  return (
    <ScreenContainer title="Gym pass">
      <View style={styles.head}>
        <Text style={styles.title}>{m?.gym.name ?? ' '}</Text>
        <Text style={styles.muted}>{m ? (m.plan.kind === 'trial' ? `${m.plan.days}-day trial · #${m.orderNo}` : `${m.plan.label} · #${m.orderNo}`) : ' '}</Text>
      </View>

      <View style={styles.card}>
        {showing ? (
          <>
            <View style={styles.qr}>
              <QrCode value={pass.code} size={size} label="Your gym pass. Show it at the desk to check in." />
            </View>
            <Text style={styles.code} selectable accessibilityLabel="The code under your QR, for the desk to type if their camera can’t scan">
              {pass.code}
            </Text>
            {pass.checkedInToday ? (
              <View style={styles.inRow}>
                <Ionicons name="checkmark-circle" size={20} color={Brand.success} />
                <Text style={styles.in}>Checked in today</Text>
              </View>
            ) : (
              <Badge label={MEMBERSHIP_STATE[pass.state].label} tone={MEMBERSHIP_STATE[pass.state].tone} />
            )}
            <Text style={styles.muted} accessibilityLiveRegion="polite">{`New code in ${seconds}s. A screenshot won’t work.`}</Text>
          </>
        ) : refused ? (
          <View style={styles.refused}>
            <Ionicons name="close-circle-outline" size={40} color={Brand.warning} />
            <Text style={styles.message}>{errorText(error)}</Text>
          </View>
        ) : (
          <Skeleton height={size} width={size} radius={Radius.md} />
        )}
      </View>

      {error && !refused ? <ErrorBanner message={errorText(error)} onRetry={() => void retry()} /> : null}
      <Text style={styles.muted}>Show this at the desk. Turn your screen to face the scanner; it stays bright while the pass is open.</Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  head: { gap: 2, alignItems: 'center', marginTop: Spacing.two },
  title: { ...Typography.heading, color: Brand.text, textAlign: 'center' },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted, textAlign: 'center' },
  card: { alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  qr: { padding: Spacing.two, borderRadius: Radius.md, backgroundColor: '#FFFFFF' },
  code: { ...Typography.caption, fontSize: 11, color: Brand.textFaint, textAlign: 'center', fontVariant: ['tabular-nums'] },
  inRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  in: { ...Typography.bodyStrong, color: Brand.success },
  refused: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four },
  message: { ...Typography.body, color: Brand.text, textAlign: 'center' },
});
