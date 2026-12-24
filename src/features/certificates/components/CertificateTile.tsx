import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import type { CertificateCard } from '@/types/certificate';
import { certificateLine } from '../lib/certificates';

/** A certificate: the issuer's logo, its title, who issued it and when, and its picture when it has one. */
export function CertificateTile({ certificate, right, footer, onPress }: { certificate: CertificateCard; right?: ReactNode; footer?: ReactNode; onPress?: () => void }) {
  const logo = certificate.issuer.logo;
  const picture = certificate.file;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${certificate.title}, ${certificateLine(certificate)}`}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <View style={styles.logo}>
          {logo ? (
            <Image source={{ uri: logo.smaller?.[0]?.url ?? logo.url }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
          ) : (
            <Ionicons name="ribbon-outline" size={22} color={Brand.primarySoft} />
          )}
        </View>
        <View style={styles.text}>
          <Text style={styles.title}>{certificate.title}</Text>
          <Text style={styles.small}>{certificateLine(certificate)}</Text>
        </View>
        {right}
      </View>
      {picture ? (
        <Image
          source={{ uri: picture.smaller?.[picture.smaller.length - 1]?.url ?? picture.url }}
          style={[styles.picture, { aspectRatio: picture.width && picture.height ? picture.width / picture.height : 4 / 3 }]}
          contentFit="cover"
          accessibilityLabel={`The certificate: ${certificate.title}`}
        />
      ) : null}
      {footer}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  pressed: { opacity: 0.8 },
  top: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  logo: { width: 44, height: 44, borderRadius: Radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.bg },
  text: { flex: 1, gap: 2 },
  title: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  picture: { width: '100%', borderRadius: Radius.md, backgroundColor: Brand.bg },
});
