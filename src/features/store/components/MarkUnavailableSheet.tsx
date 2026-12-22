import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice } from '@/features/coaching/components/Parts';
import { money } from '@/features/vendor/lib/pod';
import { Feedback } from '@/lib/haptics';
import type { DeskStoreOrder } from '@/types/store';
import { unavailableSplit } from '../lib/grocery';
import { optionsText } from '../lib/variants';

interface MarkUnavailableSheetProps {
  order: DeskStoreOrder;
  visible: boolean;
  busy: boolean;
  failure: string | null;
  onCancel: () => void;
  onConfirm: (lineIds: string[], note: string | undefined) => void;
}

/** Picking the lines the store doesn't have while packing, with what goes back to the customer for them. */
export function MarkUnavailableSheet({ order, visible, busy, failure, onCancel, onConfirm }: MarkUnavailableSheetProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const lines = order.lines.filter((l) => !l.unavailable);
  const split = unavailableSplit(order, picked);

  const toggle = (lineId: string) => {
    Feedback.select();
    setPicked((now) => (now.includes(lineId) ? now.filter((x) => x !== lineId) : [...now, lineId]));
  };

  return (
    <BottomSheet visible={visible} onClose={onCancel} title="Items you don’t have">
      <Text style={styles.muted}>Pick what you can’t send. The customer gets the money back for those and the rest goes ahead.</Text>
      <ScrollView style={styles.lines} contentContainerStyle={styles.linesBody}>
        {lines.map((l) => {
          const on = picked.includes(l.id);
          const options = optionsText(l.options);
          return (
            <Pressable
              key={l.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${l.title}${options ? `, ${options}` : ''}`}
              onPress={() => toggle(l.id)}
              style={[styles.line, on && styles.lineOn]}
            >
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? Brand.primarySoft : Brand.textFaint} />
              <View style={styles.flex}>
                <Text style={styles.strong} numberOfLines={1}>
                  {l.title}
                </Text>
                <Text style={styles.small}>{[options, `${l.quantity} × ${money(l.unitPrice)}`].filter(Boolean).join(' · ')}</Text>
              </View>
              <Text style={styles.strong}>{money(l.total)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <InputField label="Note for the customer (optional)" value={note} onChangeText={setNote} maxLength={500} placeholder="Like “Out of fresh coriander today”" />
      {picked.length ? (
        <Notice
          tone={split.whole ? 'warning' : 'info'}
          text={
            split.whole
              ? `That’s everything left on the order, so it’s cancelled and ${money(split.amount)} goes back to the customer.`
              : `${money(split.amount)} goes back to the customer for ${picked.length === 1 ? 'this item' : 'these items'}, with a credit note.`
          }
        />
      ) : null}
      {failure ? <ErrorBanner message={failure} /> : null}
      <PrimaryButton
        label={split.whole ? 'Cancel and refund' : picked.length ? `Refund ${money(split.amount)}` : 'Pick an item'}
        onPress={() => onConfirm(picked, note.trim() || undefined)}
        loading={busy}
        disabled={!picked.length}
      />
      <PrimaryButton label="Not now" variant="outline" onPress={onCancel} disabled={busy} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  muted: { ...Typography.body, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  lines: { maxHeight: 280, flexGrow: 0 },
  linesBody: { gap: Spacing.two },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.two, borderRadius: Radius.md, borderWidth: 1, borderColor: Brand.border },
  lineOn: { borderColor: Brand.primarySoft },
  flex: { flex: 1, gap: 2 },
});
