import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ListRow } from '@/components/ui/ListRow';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { certificateLine } from '@/features/certificates/lib/certificates';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { PassportService } from '@/services/passport-service';
import type { JourneyItem, PassportOverview, PassportSection } from '@/types/passport';
import { entryLine, SECTION_KEYS, SECTIONS } from '../lib/passport';
import { JourneyRow, useOpenPassportItem } from './JourneyRow';
import { PassportMenu } from './PassportMenu';
import { PassportRow } from './PassportRow';

const JOURNEY_FIRST = 3;

function SectionBlock({ section, passport }: { section: PassportSection; passport: PassportOverview }) {
  const router = useRouter();
  const open = useOpenPassportItem();
  const { label, icon } = SECTIONS[section];
  const entries = passport.sections[section];
  const records = passport.verifiedRecords.filter((r) => r.section === section);
  const isPublic = passport.privacy.visibility === 'selected';
  return (
    <View style={styles.block}>
      <View style={styles.head}>
        <Ionicons name={icon} size={20} color={Brand.primarySoft} />
        <Text style={styles.heading} accessibilityRole="header">
          {label}
        </Text>
        <TextLink label={`Add to ${label}`} muted onPress={() => router.push({ pathname: '/(customer)/passport/entry/new', params: { section } })} />
      </View>
      {records.map((r) => (
        <PassportRow
          key={r.id}
          title={r.title}
          line={certificateLine(r)}
          verification={r.verification}
          revoked={r.status === 'revoked'}
          visible={r.shown && r.status === 'valid'}
          onPress={() => open(r)}
        />
      ))}
      {entries.map((e) => (
        <PassportRow
          key={e.id}
          title={e.title}
          line={entryLine(e)}
          verification={e.verification}
          hasFile={!!e.attachment}
          visible={isPublic && e.shown}
          onPress={() => open({ id: e.id })}
        />
      ))}
      {records.length || entries.length ? null : <Text style={styles.none}>Nothing here yet.</Text>}
    </View>
  );
}

/** Your own passport under your profile: who can see it, the start of My Journey, and the six sections. */
export function PassportTab() {
  const router = useRouter();
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(() => PassportService.overview(token));
  useRefetchOnFocus(reload);
  const isPublic = data?.privacy.visibility === 'selected';
  const shownOf = (item: JourneyItem) => item.shown && (item.itemType === 'record' ? item.status === 'valid' : isPublic);

  return (
    <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload}>
      {data ? (
        <View style={styles.wrap}>
          <View style={styles.head}>
            <Text style={styles.heading} accessibilityRole="header">
              Student Passport
            </Text>
            <PassportMenu />
          </View>
          <View style={styles.privacy}>
            <ListRow
              icon={isPublic ? 'eye-outline' : 'lock-closed-outline'}
              title={isPublic ? 'Selected entries are shown' : 'Your passport is private'}
              subtitle={isPublic ? 'People see only the entries you marked. Tap to change.' : 'Only you see your entries. Tap to change.'}
              onPress={() => router.push('/(customer)/passport/privacy')}
            />
          </View>

          <View style={styles.block}>
            <View style={styles.head}>
              <Ionicons name="trail-sign-outline" size={20} color={Brand.primarySoft} />
              <Text style={styles.heading} accessibilityRole="header">
                My Journey
              </Text>
              {data.timeline.length ? <TextLink label="See all" muted onPress={() => router.push('/(customer)/passport/journey')} /> : null}
            </View>
            {data.timeline.length ? (
              data.timeline
                .slice(0, JOURNEY_FIRST)
                .map((item, i, shown) => <JourneyRow key={`${item.itemType}-${item.id}`} item={item} last={i === shown.length - 1} visible={shownOf(item)} />)
            ) : (
              <Text style={styles.none}>Add your studies, work and projects below. They line up here by date, with the certificates your college issues.</Text>
            )}
          </View>

          {SECTION_KEYS.map((section) => (
            <SectionBlock key={section} section={section} passport={data} />
          ))}
        </View>
      ) : null}
    </AsyncBoundary>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.four },
  privacy: { paddingHorizontal: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  block: { gap: Spacing.two },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 32 },
  heading: { ...Typography.bodyStrong, color: Brand.text, flex: 1 },
  none: { ...Typography.caption, color: Brand.textMuted },
});
