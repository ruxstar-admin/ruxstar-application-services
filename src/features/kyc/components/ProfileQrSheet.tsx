import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { QrCode } from './QrCode';

/** Only the QR code to someone's public profile, to hold up for others to scan: no card number, Aadhaar or PAN. Same as the website. */
export function ProfileQrSheet({ name, profileUrl, visible, onClose }: { name: string; profileUrl: string; visible: boolean; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.wrap}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.line}>Verified on Ruxstar</Text>
        <View style={styles.code}>
          <QrCode value={profileUrl} size={264} label={`QR code to ${name}'s public profile`} />
        </View>
        <Text style={styles.line}>Scan to open the public profile</Text>
      </View>
      <PrimaryButton label="Close" onPress={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: Spacing.two, paddingBottom: Spacing.three },
  name: { ...Typography.heading, color: Brand.text, textAlign: 'center' },
  line: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  code: { overflow: 'hidden', borderRadius: Radius.md },
});
