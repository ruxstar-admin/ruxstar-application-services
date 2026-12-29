import { useCallback, useEffect, useState } from 'react';
import { Animated, AppState, StyleSheet, Text, Vibration, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useFocusEffect, useRouter } from 'expo-router';
import newOrderSound from '@/assets/sounds/new-order.wav';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { STORE_PATHS } from '@/features/store/lib/module';
import { useAuthToken } from '@/hooks/use-auth-token';
import { ShopOrderService } from '@/services/order-service';
import type { WaitingOrder } from '@/types/order';
import { acceptWithin, newOrderTitle } from '../lib/new-orders';

const POLL_MS = 15_000;
const RING_MS = 30_000;

/** Orders already rung for, shared by every portal tab. */
const rung = new Set<string>();

/** Rings, vibrates and flashes for a new paid order while a portal tab is open, once per order, for up to 30 seconds. */
export function NewOrders() {
  const router = useRouter();
  const token = useAuthToken();
  const player = useAudioPlayer(newOrderSound);
  const [orders, setOrders] = useState<WaitingOrder[]>([]);
  const [ringing, setRinging] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [glow] = useState(() => new Animated.Value(0));

  useFocusEffect(
    useCallback(() => {
      let live = true;
      const look = () => {
        if (AppState.currentState !== 'active') return;
        ShopOrderService.waiting(token)
          .then((list) => {
            if (!live) return;
            setNow(Date.now());
            setOrders(list);
            const fresh = list.filter((o) => !rung.has(o.id));
            fresh.forEach((o) => rung.add(o.id));
            if (fresh.length) setRinging(true);
            if (!list.length) setRinging(false);
          })
          .catch(() => undefined);
      };
      setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => undefined);
      look();
      const timer = setInterval(look, POLL_MS);
      return () => {
        live = false;
        clearInterval(timer);
        setRinging(false);
      };
    }, [token]),
  );

  useEffect(() => {
    if (!ringing) return;
    Vibration.vibrate([0, 600, 400], true);
    try {
      player.loop = true;
      player.seekTo(0).catch(() => undefined);
      player.play();
    } catch {
      // The vibration and the flash still show.
    }
    const blink = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 350, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 350, useNativeDriver: true }),
      ]),
    );
    blink.start();
    const stop = setTimeout(() => setRinging(false), RING_MS);
    return () => {
      clearTimeout(stop);
      blink.stop();
      glow.setValue(0);
      Vibration.cancel();
      try {
        player.pause();
      } catch {
        // Already released with the screen.
      }
    };
  }, [ringing, player, glow]);

  const first = orders[0];
  if (!first) return null;

  const open = () => {
    setRinging(false);
    router.push(first.kind === 'print' ? { pathname: '/(vendor)/sale/[id]', params: { id: first.id } } : { pathname: STORE_PATHS[first.kind].deskOrder, params: { id: first.id } });
  };

  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <Animated.View pointerEvents="none" style={[styles.flash, { opacity: glow }]} />
      <Text style={styles.title}>{newOrderTitle(first, orders.length)}</Text>
      <Text style={styles.text}>{acceptWithin(first.acceptBy, now)}</Text>
      <PrimaryButton label="Open" onPress={open} />
      {ringing ? <PrimaryButton label="Stop sound" variant="outline" onPress={() => setRinging(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.three, borderWidth: 2, borderColor: Brand.warning, borderRadius: Radius.lg, overflow: 'hidden' },
  flash: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: Brand.warning + '59' },
  title: { ...Typography.bodyStrong, color: Brand.text },
  text: { ...Typography.body, color: Brand.textMuted },
});
