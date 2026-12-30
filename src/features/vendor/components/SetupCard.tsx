import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StepBar } from '@/components/ui/StepBar';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { draftStep, SETUP_LABEL, setupPath, setupScore, SIGNUP_STEPS } from '@/features/vendor/lib/setup';
import type { Business, BusinessMissing } from '@/types/business';

/** How far a draft has got: its step, what is done, and one tap to what comes next. */
export function SetupCard({ business, onPhoto }: { business: Business; onPhoto: () => void }) {
  const router = useRouter();
  const score = setupScore(business);
  const open = (item: BusinessMissing) => (item === 'photo' ? onPhoto() : router.push({ pathname: setupPath(item), params: { id: business.id } }));
  return (
    <View style={styles.card}>
      <StepBar steps={SIGNUP_STEPS} at={draftStep(business)} />
      {score ? (
        <>
          <Text style={styles.muted}>{score.next ? `${score.done} of ${score.total} done` : 'Everything is there. Check it below, then publish it.'}</Text>
          <View style={styles.track} accessibilityRole="progressbar" accessibilityLabel={`${score.done} of ${score.total} done`}>
            <View style={[styles.fill, { width: `${score.percent}%` }]} />
          </View>
          {business.setup.map((s) => (
            <ListRow
              key={s.item}
              icon={s.done ? 'checkmark-circle-outline' : 'add-circle-outline'}
              title={SETUP_LABEL[s.item]}
              subtitle={s.done ? 'Done' : 'To do'}
              onPress={() => open(s.item)}
            />
          ))}
          {score.next ? <PrimaryButton label={`Next: ${SETUP_LABEL[score.next]}`} onPress={() => open(score.next!)} /> : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  muted: { ...Typography.caption, fontSize: 14, color: Brand.textMuted },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: Brand.surfaceAlt },
  fill: { height: 6, borderRadius: 3, backgroundColor: Brand.primary },
});
