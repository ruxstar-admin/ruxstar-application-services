import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/ui/Avatar';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { typedMention, withMention } from '@/features/social/lib/mentions';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { Feedback } from '@/lib/haptics';
import { ProfileService } from '@/services/profile-service';

type Found = Awaited<ReturnType<typeof ProfileService.search>>;
const SHOWN = 4;

/** People to pick while an @name is typed. `caret` comes from the field's onSelectionChange. */
export function Mentions({ text, caret, max, onChange }: { text: string; caret: number; max: number; onChange: (text: string) => void }) {
  const token = useAuthToken();
  const q = typedMention(text, Math.min(caret, text.length))?.q ?? '';
  const asked = useDebouncedValue(q, 180);
  const [found, setFound] = useState<{ q: string; people: Found } | null>(null);

  useEffect(() => {
    if (!asked) return;
    let live = true;
    ProfileService.search(token, asked)
      .then((people) => live && setFound({ q: asked, people: people.slice(0, SHOWN) }))
      .catch(() => live && setFound(null));
    return () => {
      live = false;
    };
  }, [asked, token]);

  if (!q || !found?.people.length || !q.toLowerCase().startsWith(found.q.toLowerCase())) return null;
  return (
    <View style={styles.list} accessibilityLabel="People to mention">
      {found.people.map((p) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          accessibilityLabel={`Mention ${p.name}, @${p.username}`}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          onPress={() => {
            const next = withMention(text, Math.min(caret, text.length), p.username, max);
            if (!next) return Feedback.error();
            Feedback.select();
            onChange(next);
          }}
        >
          <Avatar name={p.name} uri={p.avatarUrl} size={32} />
          <Text style={styles.name} numberOfLines={1}>
            {p.name}
          </Text>
          <Text style={styles.user} numberOfLines={1}>
            @{p.username}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: Radius.md, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48, paddingHorizontal: Spacing.three },
  pressed: { backgroundColor: Brand.surfaceAlt },
  name: { ...Typography.bodyStrong, color: Brand.text, flexShrink: 1 },
  user: { ...Typography.caption, color: Brand.textMuted, flexShrink: 1 },
});
