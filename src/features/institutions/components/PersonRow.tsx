import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/ui/Avatar';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import type { InstitutionPerson } from '@/types/institution';

/** A person in an institution's lists, with lines under their name and optional buttons below. */
export function PersonRow({
  person,
  lines,
  right,
  actions,
  onPress,
}: {
  person: InstitutionPerson;
  lines: (string | null)[];
  right?: ReactNode;
  actions?: ReactNode;
  onPress?: () => void;
}) {
  const shown = lines.filter((l): l is string => !!l);
  const body = (
    <>
      <View style={styles.top}>
        <Avatar name={person.name} uri={person.avatarUrl ?? undefined} size={44} />
        <View style={styles.text}>
          <Text style={styles.name}>{person.name}</Text>
          {person.username ? <Text style={styles.small}>@{person.username}</Text> : null}
          {shown.map((l) => (
            <Text key={l} style={styles.small}>
              {l}
            </Text>
          ))}
        </View>
        {right}
      </View>
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </>
  );
  if (!onPress) return <View style={styles.card}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[person.name, ...shown].join('. ')}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  pressed: { opacity: 0.8 },
  top: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  text: { flex: 1, gap: 2 },
  name: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  actions: { flexDirection: 'row', gap: Spacing.two },
});
