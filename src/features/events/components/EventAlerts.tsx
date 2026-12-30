import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { EventsService } from '@/services/events-service';
import { errorText } from '../lib/messages';

/** Alerts by city, for when nothing is on: opt in, and stop at any time. Same as the website. */
export function EventAlerts() {
  const token = useAuthToken();
  const { data, setData } = useAsyncResource(() => EventsService.alerts(token));
  const [city, setCity] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const add = () =>
    run(async () => {
      const added = await EventsService.addAlert(token, city.trim());
      setData((all) => [...(all ?? []).filter((a) => a.id !== added.id), added]);
      setCity('');
    });
  const remove = (id: string) =>
    run(async () => {
      await EventsService.removeAlert(token, id);
      setData((all) => (all ?? []).filter((a) => a.id !== id));
    });

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Tell me about new events</Text>
      {data?.map((a) => (
        <View key={a.id} style={styles.row}>
          <Text style={styles.text}>{`We’ll tell you when an event goes on sale in ${a.city}.`}</Text>
          <Text accessibilityRole="button" accessibilityLabel={`Stop alerts for ${a.city}`} style={styles.link} onPress={() => (busy ? undefined : void remove(a.id))}>
            Stop
          </Text>
        </View>
      ))}
      <InputField label="City" value={city} onChangeText={setCity} maxLength={60} autoCapitalize="words" autoComplete="address-line2" placeholder="e.g. Hyderabad" error={error ?? undefined} />
      <PrimaryButton label="Notify me" loading={busy} disabled={city.trim().length < 2} onPress={() => void add()} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  title: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  text: { ...Typography.caption, fontSize: 14, color: Brand.textMuted, flex: 1 },
  link: { ...Typography.bodyStrong, fontSize: 14, color: Brand.primarySoft, padding: Spacing.two },
});
