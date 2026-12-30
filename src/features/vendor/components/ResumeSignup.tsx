import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ListRow } from '@/components/ui/ListRow';
import { Brand, Radius } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { SignupService } from '@/services/signup-service';

/** The business you started adding and left. Nothing shows without one, or when it can't be read. */
export function ResumeSignup() {
  const router = useRouter();
  const token = useAuthToken();
  const { data, reload } = useAsyncResource(() => SignupService.get(token));
  useRefetchOnFocus(reload);
  if (!data) return null;
  const name = data.values.name.trim();
  return (
    <View style={styles.card}>
      <ListRow
        icon="create-outline"
        title={name ? `Finish adding ${name}` : 'Finish adding your business'}
        subtitle="Your details are saved. Carry on where you stopped."
        onPress={() => router.push('/(vendor)/businesses/new')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface, overflow: 'hidden' },
});
