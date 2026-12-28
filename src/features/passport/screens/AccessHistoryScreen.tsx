import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { AccessList } from '../components/AccessList';

/** Everyone who opened a link or QR code you made, across all of them. */
export function AccessHistoryScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="Access history" onBack={() => router.back()} />
      </View>
      <AccessList header={<Text style={styles.lead}>Each time someone opens or downloads something from a passport link you shared.</Text>} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  top: { paddingHorizontal: Spacing.three },
  lead: { ...Typography.body, color: Brand.textMuted },
});
