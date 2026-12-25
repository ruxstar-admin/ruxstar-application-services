import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { dayOf } from '@/features/certificates/lib/certificates';
import type { JourneyItem } from '@/types/passport';
import { periodText, SECTIONS } from '../lib/passport';
import { PassportRow } from './PassportRow';

/** Opens an entry's details, or a record checked by its credential ID. */
export function useOpenPassportItem() {
  const router = useRouter();
  return (item: { id: string; credentialId?: string | null }) =>
    item.credentialId
      ? router.push({ pathname: '/(customer)/certificate/[credentialId]', params: { credentialId: item.credentialId } })
      : router.push({ pathname: '/(customer)/passport/entry/[id]', params: { id: item.id } });
}

/** When it happened: its own dates, the day a record was issued, or the day an undated entry was added. */
const whenText = (item: JourneyItem) => (item.itemType === 'record' ? `Issued ${dayOf(item.date)}` : (periodText(item) ?? `Added ${dayOf(item.date)}`));

/** One step of My Journey on its rail. `year` heads the first step of each year. */
export function JourneyRow({ item, year, last, visible }: { item: JourneyItem; year?: string; last: boolean; visible: boolean }) {
  const open = useOpenPassportItem();
  const verified = item.verification === 'institution_verified';
  return (
    <View>
      {year ? (
        <Text style={styles.year} accessibilityRole="header">
          {year}
        </Text>
      ) : null}
      <View style={styles.step}>
        <View style={styles.rail}>
          <View style={[styles.dot, verified && styles.dotVerified]} />
          {last ? null : <View style={styles.line} />}
        </View>
        <View style={styles.body}>
          <Text style={styles.when}>{whenText(item)}</Text>
          <PassportRow
            title={item.title}
            line={[item.organization, item.subtitle].filter(Boolean).join(' · ')}
            verification={item.verification}
            section={SECTIONS[item.section]?.label}
            revoked={item.status === 'revoked'}
            hasFile={item.itemType === 'entry' && item.hasAttachment}
            visible={visible}
            onPress={() => open(item)}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  year: { ...Typography.heading, color: Brand.text, paddingBottom: Spacing.two },
  step: { flexDirection: 'row', gap: Spacing.three },
  rail: { width: 14, alignItems: 'center', paddingTop: 3 },
  dot: { width: 12, height: 12, borderRadius: Radius.pill, borderWidth: 2, borderColor: Brand.primarySoft },
  dotVerified: { borderColor: Brand.success, backgroundColor: Brand.success },
  line: { flex: 1, width: 2, backgroundColor: Brand.border, marginTop: Spacing.one },
  body: { flex: 1, gap: Spacing.two, paddingBottom: Spacing.three },
  when: { ...Typography.caption, color: Brand.textMuted },
});
