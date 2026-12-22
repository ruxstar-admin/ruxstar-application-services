import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAwakeWhileFocused } from '@/features/events/hooks/use-awake-while-focused';
import { useScanSounds } from '@/features/events/hooks/use-scan-sounds';
import { repeatFilter } from '@/features/events/lib/gate';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { GymDeskService } from '@/services/gym-service';
import type { CheckinResult } from '@/types/gym';
import { CHECKIN_RESULT, SCAN_TONE, dateText } from '../lib/gym';

/** The same QR held in front of the camera is read many times a second; it counts once in this window. */
const REPEAT_MS = 4000;
/** The result stays up this long, then the scanner goes back to "ready". */
const PANEL_MS = 8000;

type Tone = 'success' | 'warning' | 'error';
const COLORS: Record<Tone, string> = { success: Brand.success, warning: Brand.warning, error: Brand.error };

interface Panel {
  tone: Tone;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  who: string | null;
  membershipId: string | null;
}

const panelOf = (res: CheckinResult): Panel => {
  const shown = CHECKIN_RESULT[res.result];
  const m = res.member;
  return {
    tone: shown.tone,
    icon: shown.icon,
    title: shown.title,
    message: res.message,
    who: m ? [m.name, m.plan, `until ${dateText(m.endDate)}`, `${m.visits} ${m.visits === 1 ? 'visit' : 'visits'}`].join(' · ') : null,
    membershipId: m?.membershipId ?? null,
  };
};

/** The desk's scanner: point the camera at a member's pass for green, amber or red; or type the code under it. */
export function ScanPassScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [checking, setChecking] = useState(false);
  const [torch, setTorch] = useState(false);
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState('');
  const [typeError, setTypeError] = useState<string | null>(null);
  const [today, setToday] = useState(0);
  const busy = useRef(false);
  const [firstRead] = useState(() => repeatFilter(REPEAT_MS));
  const panelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sound = useScanSounds();
  useAwakeWhileFocused('ruxstar-gym-desk');

  useEffect(
    () => () => {
      if (panelTimer.current) clearTimeout(panelTimer.current);
    },
    [],
  );

  const show = (next: Panel) => {
    if (next.tone === 'success') Feedback.success();
    else if (next.tone === 'warning') Feedback.warning();
    else Feedback.error();
    sound(SCAN_TONE[next.tone]);
    setPanel(next);
    if (panelTimer.current) clearTimeout(panelTimer.current);
    panelTimer.current = setTimeout(() => setPanel(null), PANEL_MS);
  };

  /** Each read is its own check-in attempt; the API answers a repeat today with "already". */
  const check = async (value: string) => {
    setChecking(true);
    try {
      const res = await GymDeskService.scan(token, id, value, { idempotencyKey: newIdempotencyKey() });
      if (res.result === 'checked_in') setToday((n) => n + 1);
      show(panelOf(res));
      return true;
    } catch (err) {
      show({ tone: 'error', icon: 'cloud-offline', title: 'Couldn’t check', message: errorText(err), who: null, membershipId: null });
      return false;
    } finally {
      setChecking(false);
    }
  };

  const onScan = ({ data }: BarcodeScanningResult) => {
    if (busy.current || typing || !firstRead(data)) return;
    busy.current = true;
    void check(data).finally(() => {
      busy.current = false;
    });
  };

  const submitTyped = async () => {
    const value = code.trim();
    if (!value) {
      setTypeError('Type the code shown under the member’s QR.');
      return;
    }
    setTypeError(null);
    if (await check(value)) {
      setTyping(false);
      setCode('');
    }
  };

  const color = panel ? COLORS[panel.tone] : null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Scan a pass" onBack={() => router.back()} />
      </View>

      <View style={styles.camera}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={typing ? undefined : onScan}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.noCamera]}>
            <Ionicons name="camera-outline" size={36} color={Brand.textMuted} />
            <Text style={styles.noCameraText}>
              {permission?.canAskAgain === false ? 'Camera is off for Ruxstar. Turn it on in Settings, or type the code below.' : 'Allow the camera to scan passes.'}
            </Text>
            {permission?.canAskAgain !== false ? <PrimaryButton label="Allow camera" onPress={() => void requestPermission()} /> : null}
          </View>
        )}
        {permission?.granted && !panel ? <View style={styles.frame} pointerEvents="none" /> : null}
        {permission?.granted ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={torch ? 'Turn the torch off' : 'Turn the torch on'}
            onPress={() => {
              Feedback.tap();
              setTorch(!torch);
            }}
            style={styles.torch}
          >
            <Ionicons name={torch ? 'flashlight' : 'flashlight-outline'} size={20} color={Brand.text} />
          </Pressable>
        ) : null}
        {checking ? (
          <View style={styles.checking}>
            <ActivityIndicator color={Brand.text} />
          </View>
        ) : null}
        {panel && color ? (
          <View style={[styles.panel, { backgroundColor: color }]} accessibilityLiveRegion="assertive" accessibilityRole="alert">
            <View style={styles.panelHead}>
              <Ionicons name={panel.icon} size={34} color="#0D0C12" />
              <Text style={styles.panelTitle}>{panel.title}</Text>
            </View>
            {panel.who ? <Text style={styles.panelWho}>{panel.who}</Text> : null}
            <Text style={styles.panelText}>{panel.message}</Text>
            {panel.membershipId ? (
              <Text style={styles.panelLink} onPress={() => router.push({ pathname: '/(customer)/gym-desk/member/[id]', params: { id: panel.membershipId! } })}>
                Open membership
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={styles.bottom}>
        <Text style={styles.small}>{today ? `${today} checked in on this phone since opening the scanner` : 'Ask the member to open their pass in the Ruxstar app. Codes change every minute.'}</Text>
        <View style={styles.actions}>
          <View style={styles.action}>
            <PrimaryButton label="Type the code" variant="outline" onPress={() => setTyping(true)} />
          </View>
          <View style={styles.action}>
            <PrimaryButton label="Find a member" variant="outline" onPress={() => router.push({ pathname: '/(customer)/gym-desk/[id]/members', params: { id } })} />
          </View>
        </View>
      </View>

      <BottomSheet
        visible={typing}
        onClose={() => {
          setTyping(false);
          setTypeError(null);
        }}
        title="Type the pass code"
      >
        <InputField
          value={code}
          onChangeText={setCode}
          placeholder="RXG1.…"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={submitTyped}
          error={typeError ?? undefined}
          hint="The code printed under the member’s QR. It changes every minute, so type it while they show it. Or find them in Members and check them in by hand."
        />
        <PrimaryButton label="Check in" loading={checking} onPress={submitTyped} />
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  header: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  camera: { flex: 1, marginHorizontal: Spacing.three, borderRadius: Radius.xl, overflow: 'hidden', backgroundColor: '#000' },
  noCamera: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four, backgroundColor: Brand.surface },
  noCameraText: { ...Typography.body, color: Brand.textMuted, textAlign: 'center' },
  frame: { position: 'absolute', alignSelf: 'center', top: '18%', width: '62%', aspectRatio: 1, borderRadius: Radius.xl, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)' },
  torch: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(13,12,18,0.6)',
  },
  checking: { position: 'absolute', top: Spacing.two, left: Spacing.two, padding: Spacing.two, borderRadius: Radius.pill, backgroundColor: 'rgba(13,12,18,0.6)' },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: Spacing.four, gap: Spacing.one },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  panelTitle: { ...Typography.title, fontSize: 26, color: '#0D0C12', flex: 1 },
  panelWho: { ...Typography.bodyStrong, fontSize: 17, color: '#0D0C12' },
  panelText: { ...Typography.body, fontSize: 16, color: '#0D0C12' },
  panelLink: { ...Typography.bodyStrong, fontSize: 15, color: '#0D0C12', textDecorationLine: 'underline', paddingTop: Spacing.one },
  bottom: { padding: Spacing.three, gap: Spacing.two },
  small: { ...Typography.caption, color: Brand.textMuted },
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: { flex: 1 },
});
