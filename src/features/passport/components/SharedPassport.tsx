import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Spacing, Typography, Brand } from '@/constants/theme';
import type { PublicPassportEntry } from '@/types/passport';
import { entryLine, SECTION_KEYS, SECTIONS } from '../lib/passport';
import { PassportRow } from './PassportRow';

/** The entries someone chose to share, by section; sections with none are left out. */
export function SharedPassport({ owner, entries }: { owner: string; entries: PublicPassportEntry[] }) {
  const router = useRouter();
  return (
    <View style={styles.wrap}>
      {SECTION_KEYS.map((section) => {
        const mine = entries.filter((e) => e.section === section);
        if (!mine.length) return null;
        return (
          <View key={section} style={styles.block}>
            <Text style={styles.heading} accessibilityRole="header">
              {SECTIONS[section].label}
            </Text>
            {mine.map((e) => (
              <PassportRow
                key={e.id}
                title={e.title}
                line={entryLine(e)}
                verification={e.verification}
                onPress={() => router.push({ pathname: '/(customer)/passport/shared/[owner]/[id]', params: { owner, id: e.id } })}
              />
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.four, paddingTop: Spacing.two },
  block: { gap: Spacing.two },
  heading: { ...Typography.bodyStrong, color: Brand.text },
});
