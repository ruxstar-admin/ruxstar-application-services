import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice } from '@/features/coaching/components/Parts';
import { Feedback } from '@/lib/haptics';
import { shareTokenOf } from '../lib/share';

/** Opens a passport someone shared, from its QR code or its link. */
export function OpenShareScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [wrongCode, setWrongCode] = useState(false);
  const opened = useRef(false);

  const open = (value: string) => {
    const token = shareTokenOf(value);
    if (!token || opened.current) return !!token;
    opened.current = true;
    Feedback.success();
    router.replace({ pathname: '/(customer)/passport/share/[token]', params: { token } });
    return true;
  };

  const submit = () => {
    if (open(text)) return;
    Feedback.error();
    setProblem('That isn’t a Ruxstar passport link. Copy the whole link and try again.');
  };

  return (
    <ScreenContainer title="Open a shared passport">
      <Text style={styles.lead}>Scan the QR code someone shows you, or paste the link they sent. They can see that you opened it.</Text>
      <View style={styles.camera}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => setWrongCode(!open(data))}
          />
        ) : (
          <View style={styles.noCamera}>
            <Text style={styles.noCameraText}>
              {permission?.canAskAgain === false ? 'Camera is off for Ruxstar. Turn it on in Settings, or paste the link below.' : 'Allow the camera to scan a passport QR.'}
            </Text>
            {permission?.canAskAgain !== false ? <PrimaryButton label="Allow camera" onPress={() => void requestPermission()} /> : null}
          </View>
        )}
      </View>
      {wrongCode ? <Notice tone="warning" text="That QR code isn’t a Ruxstar passport." /> : null}
      <InputField
        label="Or paste the link"
        value={text}
        onChangeText={(value) => {
          setText(value);
          setProblem(null);
        }}
        placeholder="https://ruxstar.com/passport/share/…"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={submit}
        error={problem ?? undefined}
      />
      <PrimaryButton label="Open" onPress={submit} disabled={!text.trim()} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  camera: { width: '100%', aspectRatio: 1, borderRadius: Radius.xl, overflow: 'hidden', backgroundColor: Brand.surface },
  noCamera: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  noCameraText: { ...Typography.body, color: Brand.textMuted, textAlign: 'center' },
});
