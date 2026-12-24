import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ListRow } from '@/components/ui/ListRow';
import { TextLink } from '@/components/ui/TextLink';
import { Spacing } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import type { CertificateCard } from '@/types/certificate';
import { certificateLine } from '../lib/certificates';

const FIRST = 3;

/**
 * The certificates someone shows on their profile; each opens with its credential ID checked. On your own (`mine`), a link
 * to choose which to show.
 */
export function ProfileCertificates({ certificates, mine = false }: { certificates: CertificateCard[]; mine?: boolean }) {
  const router = useRouter();
  const [all, setAll] = useState(false);
  if (!certificates.length) return null;
  const shown = all ? certificates : certificates.slice(0, FIRST);
  return (
    <View style={styles.block}>
      <Section title="Certificates" />
      {shown.map((c) => (
        <ListRow
          key={c.id}
          icon="ribbon-outline"
          title={c.title}
          subtitle={certificateLine(c)}
          onPress={() => router.push({ pathname: '/(customer)/certificate/[credentialId]', params: { credentialId: c.credentialId } })}
        />
      ))}
      {certificates.length > FIRST ? <TextLink label={all ? 'Show fewer' : `Show all ${certificates.length}`} muted onPress={() => setAll(!all)} /> : null}
      {mine ? <TextLink label="Choose which to show" muted onPress={() => router.push('/(customer)/certificates')} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
});
