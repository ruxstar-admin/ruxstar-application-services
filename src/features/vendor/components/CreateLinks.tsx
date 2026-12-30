import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ListRow } from '@/components/ui/ListRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { createOptions, type CreateOption } from '@/features/vendor/lib/create-options';
import type { Business } from '@/types/business';

/** Add a product, event, coupon or post. With more than one business it could be for, asks which. Same as the website. */
export function CreateLinks({ businesses }: { businesses: Business[] }) {
  const router = useRouter();
  const [asking, setAsking] = useState<CreateOption | null>(null);
  const options = createOptions(businesses);
  if (!options.length) return null;
  const open = (href: Href) => {
    setAsking(null);
    router.push(href);
  };
  return (
    <View style={styles.block}>
      <Text style={styles.section}>Add something</Text>
      <View style={styles.list}>
        {options.map((o) => (
          <ListRow key={o.label} icon={o.icon} title={o.label} onPress={() => (o.targets.length === 1 ? open(o.targets[0]!.href) : setAsking(o))} />
        ))}
      </View>
      <BottomSheet visible={!!asking} onClose={() => setAsking(null)} title={asking ? `${asking.label}: which business?` : undefined}>
        {asking?.targets.map((t) => <ListRow key={t.id} icon={asking.icon} title={t.name} onPress={() => open(t.href)} />)}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
  section: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.two },
  list: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, paddingHorizontal: Spacing.three },
});
