import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { EventStaffService } from '@/services/events-service';
import type { GateSetup } from '@/types/events';
import { errorText } from '../lib/messages';

const MAX_GATES = 20;

/** The event's gates, whether people are scanned out, and whether they can come back in. Same as the website. */
export function GatesForm({ eventId, gate, onDone, onClose }: { eventId: string; gate: GateSetup; onDone: () => void; onClose: () => void }) {
  const token = useAuthToken();
  const [gates, setGates] = useState<{ id?: string; name: string }[]>(gate.gates);
  const [exits, setExits] = useState(gate.exits);
  const [reentry, setReentry] = useState(gate.reentry);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const names = gates.map((g) => g.name.trim());
    if (names.some((n) => !n) || new Set(names.map((n) => n.toLowerCase())).size < names.length) return setError('Give each gate its own name.');
    setBusy(true);
    setError(null);
    try {
      await EventStaffService.saveGates(token, eventId, {
        gates: gates.map((g) => ({ ...(g.id ? { id: g.id } : {}), name: g.name.trim() })),
        exits,
        reentry: exits && reentry,
      });
      Feedback.success();
      onDone();
    } catch (err) {
      Feedback.error();
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Gates and exits</Text>
      <Text style={styles.hint}>Small event with one entrance? You can leave this empty.</Text>
      {gates.map((g, i) => (
        <View key={g.id ?? `new${i}`} style={styles.row}>
          <View style={styles.flex}>
            <InputField
              label={`Gate ${i + 1}`}
              value={g.name}
              maxLength={40}
              placeholder="e.g. Main gate"
              onChangeText={(name) => setGates((all) => all.map((x, j) => (j === i ? { ...x, name } : x)))}
            />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove gate ${i + 1}`} hitSlop={8} style={styles.remove} onPress={() => setGates((all) => all.filter((_, j) => j !== i))}>
            <Ionicons name="trash-outline" size={20} color={Brand.textMuted} />
          </Pressable>
        </View>
      ))}
      {gates.length < MAX_GATES ? <TextLink label="Add a gate" onPress={() => setGates((all) => [...all, { name: '' }])} /> : null}
      <ToggleRow title="Scan people out" subtitle="Know how many are inside. A ticket can’t be used again while its holder is inside" value={exits} onValueChange={setExits} />
      {exits ? (
        <ToggleRow title="Let them come back in" subtitle="People who were scanned out can enter again with the same ticket" value={reentry} onValueChange={setReentry} />
      ) : null}
      {error ? <ErrorBanner message={error} /> : null}
      <PrimaryButton label="Save" loading={busy} onPress={() => void save()} />
      <PrimaryButton label="Cancel" variant="outline" disabled={busy} onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  title: { ...Typography.heading, fontSize: 18, color: Brand.text },
  hint: { ...Typography.caption, color: Brand.textMuted },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  flex: { flex: 1 },
  remove: { height: 52, width: 40, alignItems: 'center', justifyContent: 'center' },
});
