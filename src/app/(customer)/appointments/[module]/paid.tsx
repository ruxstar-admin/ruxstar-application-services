import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Brand } from '@/constants/theme';
import { isApptModule } from '@/features/appointments/lib/appointments';

/**
 * Where the salon and clinic checkout sends the customer back to. On Android the link opens on top of the appointment, so it
 * steps back to it; with nothing behind it, it opens the appointment from the link.
 */
export default function AppointmentPaidScreen() {
  const router = useRouter();
  const { module, order } = useLocalSearchParams<{ module: string; order?: string }>();

  useEffect(() => {
    if (router.canGoBack()) router.back();
    else if (!isApptModule(module)) router.replace('/(customer)/(tabs)/discover');
    else if (order) router.replace({ pathname: '/(customer)/appointments/[module]/booking/[id]', params: { module, id: order } });
    else router.replace({ pathname: '/(customer)/appointments/[module]', params: { module } });
  }, [router, module, order]);

  return (
    <View style={styles.container}>
      <ActivityIndicator color={Brand.primarySoft} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.bg },
});
