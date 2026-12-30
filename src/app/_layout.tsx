import { useCallback, useEffect, useRef, useState } from 'react';
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useAuthStore } from '@/stores/auth-store';
import { consumePendingLoginRoute } from '@/lib/pending-login-route';
import { ROLES } from '@/constants/roles';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import * as SplashScreen from 'expo-splash-screen';
import { STACK_SCREEN_OPTIONS } from '@/constants/motion';
import { Brand } from '@/constants/theme';
import { initMonitoring, wrapRoot } from '@/lib/monitoring';
import { initPushNotifications, usePushNotifications } from '@/lib/push-notifications';
import { ErrorFallback } from '@/components/ui/ErrorFallback';
import { AnimatedSplash } from '@/components/brand/AnimatedSplash';

initMonitoring();
initPushNotifications();

/** Expo Router renders this when any screen under the root throws during render. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return <ErrorFallback error={error} retry={retry} />;
}

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Signed-in users land in the user app; vendors enter their portal from Profile (roles stack on one account). */
const HOME = '/(customer)/(tabs)';
/** Admins and Ruxstar staff start in the console, and can open the rest of the app from its More tab. */
const CONSOLE = '/(admin)/(tabs)';

/** Renderless — controls all navigation after app start. See CLAUDE.md §6. */
function AuthGuard() {
  const router = useRouter();
  const segments = useSegments();
  const navState = useRootNavigationState();
  const { isAuthenticated, roles, _hasHydrated, setHasHydrated } = useAuthStore();
  const forcedHydration = useRef(false);
  /** Staff are taken to the console once each time they sign in or start the app; after that they move freely. */
  const landed = useRef(false);

  useEffect(() => {
    if (_hasHydrated || forcedHydration.current) return;
    const timeout = setTimeout(() => {
      forcedHydration.current = true;
      setHasHydrated(true);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [_hasHydrated, setHasHydrated]);

  useEffect(() => {
    if (!navState?.key || !_hasHydrated) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inCustomerGroup = segments[0] === '(customer)';
    const inVendorGroup = segments[0] === '(vendor)';
    const inAdminGroup = segments[0] === '(admin)';
    const inNamedGroup = inAuthGroup || inCustomerGroup || inVendorGroup || inAdminGroup;
    const team = roles.includes(ROLES.ADMIN) || roles.includes(ROLES.RUXSTAR_STAFF);

    if (!isAuthenticated) landed.current = false;
    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/welcome');
      return;
    }

    if (isAuthenticated && team) {
      const start = !landed.current || !inNamedGroup || inAuthGroup;
      landed.current = true;
      if (start && !inAdminGroup) {
        consumePendingLoginRoute();
        router.replace(CONSOLE as never);
      } else if (inVendorGroup && !roles.includes(ROLES.VENDOR)) router.replace(HOME as never);
      return;
    }

    if (isAuthenticated && inAdminGroup) {
      router.replace(HOME as never);
      return;
    }

    if (isAuthenticated && (!inNamedGroup || inAuthGroup)) {
      router.replace((consumePendingLoginRoute() ?? HOME) as never);
      return;
    }

    // The vendor portal needs its role. Delivery partners work in the separate Ruxstar Delivery app.
    if (isAuthenticated && inVendorGroup && !roles.includes(ROLES.VENDOR)) router.replace(HOME as never);
  }, [navState?.key, _hasHydrated, isAuthenticated, roles, segments, router]);

  // After the redirects above, so a tapped notification's screen opens on top of home.
  usePushNotifications(!!navState?.key && _hasHydrated);

  return null;
}

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  const ready = fontsLoaded || !!fontError;
  const [intro, setIntro] = useState(true);
  const hideSplash = useCallback(() => SplashScreen.hideAsync().catch(() => undefined), []);
  const endIntro = useCallback(() => setIntro(false), []);

  // The intro hides the native splash once it is drawn; this is only a fallback if that never happens.
  useEffect(() => {
    if (!ready) return;
    const timeout = setTimeout(hideSplash, 1500);
    return () => clearTimeout(timeout);
  }, [ready, hideSplash]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Brand.bg }}>
      <StatusBar style="light" />
      <AuthGuard />
      {/* A stack, not a slot: opening the vendor portal from Profile must keep Profile underneath for Back. */}
      <Stack screenOptions={STACK_SCREEN_OPTIONS} />
      {intro ? <AnimatedSplash onShown={hideSplash} onDone={endIntro} /> : null}
    </GestureHandlerRootView>
  );
}

export default wrapRoot(RootLayout);
