import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card } from '@/features/coaching/components/Parts';
import type { ExistingInstitution } from '@/types/institution';
import { duplicateCopy } from '../lib/institution';

/** The college someone tried to add is already on Ruxstar: open its community, or wait for Ruxstar's review of it. */
export function DuplicateNotice({ found }: { found: { field: 'name' | 'registrationNo'; existing: ExistingInstitution } }) {
  const router = useRouter();
  const copy = duplicateCopy(found);
  return (
    <Card>
      <View style={styles.body}>
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.message}>{copy.message}</Text>
        {copy.communityId ? (
          <PrimaryButton
            label="Open its community"
            variant="outline"
            onPress={() => router.push({ pathname: '/(customer)/community/[id]', params: { id: copy.communityId! } })}
          />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { gap: Spacing.two },
  title: { ...Typography.bodyStrong, color: Brand.text },
  message: { ...Typography.body, color: Brand.textMuted },
});
