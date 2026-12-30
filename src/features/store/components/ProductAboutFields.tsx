import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { InputField } from '@/components/ui/InputField';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { GroceryService } from '@/services/grocery-service';
import type { ProductStarter, ProductStarters } from '@/types/grocery';
import type { ProductSpec } from '@/types/store';
import { addIngredients, DIETS, DISCLAIMER_MAX, MAX_INGREDIENTS, MAX_SPECS, type AboutState } from '../lib/about';
import { DietMark } from './DietMark';

/** The ready-made lists; undefined until they load. Off, it loads nothing. */
export function useStarters(on: boolean): ProductStarters | undefined {
  const token = useAuthToken();
  const { data } = useAsyncResource(() => (on ? GroceryService.starters(token) : Promise.resolve(null)), `product-starters|${on}`);
  return data ?? undefined;
}

/** Sweets, bakery items and groceries to start from: fills in the name, veg or non-veg and ingredients. */
export function StarterPicker({ lists, onPick }: { lists: ProductStarters | undefined; onPick: (item: ProductStarter) => void }) {
  const [open, setOpen] = useState(false);
  if (!lists) return null;
  return (
    <>
      <PrimaryButton label="Start from a list" variant="outline" onPress={() => setOpen(true)} />
      <Text style={styles.small}>Sweets, bakery items and groceries. It fills in the name, veg or non-veg and the ingredients. Check them, then add your price and stock.</Text>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Start from a list">
        <ScrollView style={styles.sheet}>
          {lists.groups.map((g) => (
            <View key={g.key}>
              <Section title={g.label} />
              {g.items.map((item) => (
                <ListRow
                  key={item.title}
                  title={item.title}
                  onPress={() => {
                    Feedback.select();
                    onPick(item);
                    setOpen(false);
                  }}
                />
              ))}
            </View>
          ))}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

/** Veg or non-veg, ingredients, details such as length, a note for customers, and whether it can be returned. */
export function ProductAboutFields({ value, onChange, always, suggestions }: { value: AboutState; onChange: (next: AboutState) => void; always?: boolean; suggestions: readonly string[] }) {
  const [text, setText] = useState('');
  const [picking, setPicking] = useState(false);
  const set = (patch: Partial<AboutState>) => onChange({ ...value, ...patch });
  const add = () => {
    set({ ingredients: addIngredients(value.ingredients, text) });
    setText('');
  };
  const setSpec = (at: number, patch: Partial<ProductSpec>) => set({ specs: value.specs.map((s, i) => (i === at ? { ...s, ...patch } : s)) });
  const left = suggestions.filter((x) => !value.ingredients.some((y) => y.toLowerCase() === x.toLowerCase()));

  return (
    <>
      {always ? null : <ToggleRow title="It’s food or drink" subtitle="Adds veg or non-veg and the ingredients." value={value.food} onValueChange={(food) => set({ food })} />}
      {value.food ? (
        <>
          <Text style={styles.label}>Veg or non-veg</Text>
          <View style={styles.chips}>
            {DIETS.map((d) => (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityState={{ selected: value.diet === d }}
                onPress={() => {
                  Feedback.select();
                  set({ diet: value.diet === d ? null : d });
                }}
                style={[styles.chip, value.diet === d && styles.chipOn]}
              >
                <DietMark diet={d} word />
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>Ingredients (optional)</Text>
          {value.ingredients.length ? (
            <View style={styles.chips}>
              {value.ingredients.map((x) => (
                <Pressable
                  key={x}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${x}`}
                  onPress={() => {
                    Feedback.tap();
                    set({ ingredients: value.ingredients.filter((y) => y !== x) });
                  }}
                  style={styles.chip}
                >
                  <Text style={styles.chipText}>{x}</Text>
                  <Ionicons name="close" size={14} color={Brand.textMuted} />
                </Pressable>
              ))}
            </View>
          ) : null}
          {value.ingredients.length < MAX_INGREDIENTS ? (
            <>
              {left.length ? <PrimaryButton label="Choose ingredients" variant="outline" onPress={() => setPicking(true)} /> : null}
              <View style={styles.addRow}>
                <View style={styles.flex}>
                  <InputField value={text} onChangeText={setText} placeholder="Or type them, with commas" accessibilityLabel="Ingredients" onSubmitEditing={add} returnKeyType="done" />
                </View>
                <View style={styles.addButton}>
                  <PrimaryButton label="Add" variant="outline" onPress={add} disabled={!text.trim()} />
                </View>
              </View>
            </>
          ) : null}
        </>
      ) : null}

      <Section title="Details (optional)" />
      <Text style={styles.small}>Quality, size and anything else to know, such as Length: 40 cm or Shelf life: 15 days.</Text>
      {value.specs.map((s, i) => (
        <View key={i} style={styles.spec}>
          <InputField label="Detail" value={s.name} maxLength={40} placeholder="Length" onChangeText={(name) => setSpec(i, { name })} />
          <InputField label="Value" value={s.value} maxLength={120} placeholder="40 cm" onChangeText={(v) => setSpec(i, { value: v })} />
          <TextLink label="Remove this detail" muted onPress={() => set({ specs: value.specs.filter((_, j) => j !== i) })} />
        </View>
      ))}
      {value.specs.length < MAX_SPECS ? <PrimaryButton label="Add a detail" variant="outline" onPress={() => set({ specs: [...value.specs, { name: '', value: '' }] })} /> : null}
      <InputField
        label="Disclaimer (optional)"
        value={value.disclaimer}
        onChangeText={(disclaimer) => set({ disclaimer })}
        maxLength={DISCLAIMER_MAX}
        multiline
        placeholder="Contains nuts. Colour may differ a little from the photo."
      />
      <ToggleRow
        title="This product can’t be returned"
        subtitle="Customers see this before they buy. Wrong or damaged items still go to Ruxstar support."
        value={value.noReturns}
        onValueChange={(noReturns) => set({ noReturns })}
      />

      <BottomSheet visible={picking} onClose={() => setPicking(false)} title="Choose ingredients">
        <ScrollView style={styles.sheet}>
          <View style={styles.chips}>
            {left.map((x) => (
              <Pressable
                key={x}
                accessibilityRole="button"
                accessibilityLabel={`Add ${x}`}
                onPress={() => {
                  Feedback.select();
                  set({ ingredients: addIngredients(value.ingredients, x) });
                }}
                style={styles.chip}
              >
                <Ionicons name="add" size={14} color={Brand.textMuted} />
                <Text style={styles.chipText}>{x}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
        <PrimaryButton label="Done" onPress={() => setPicking(false)} />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  label: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    backgroundColor: Brand.surfaceAlt,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipOn: { borderColor: Brand.primary },
  chipText: { ...Typography.body, fontSize: 14, color: Brand.text },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  addButton: { width: 88 },
  spec: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border },
  sheet: { maxHeight: 420, flexGrow: 0 },
});
