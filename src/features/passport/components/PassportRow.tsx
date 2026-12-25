import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/components/ui/Badge';
import { Brand, Fonts, Radius, Spacing, Typography } from '@/constants/theme';
import { Feedback } from '@/lib/haptics';
import type { PassportVerification } from '@/types/passport';

const LOOK = {
  self_added: { label: 'Self uploaded', icon: 'person-outline', fg: Brand.textMuted, bg: Brand.surfaceAlt },
  institution_verified: { label: 'Institution verified', icon: 'shield-checkmark', fg: Brand.success, bg: 'rgba(52,199,89,0.16)' },
} as const;

/** Who stands behind it: the student ("Self uploaded") or a verified institution. Told by icon, words and colour. */
export function VerificationTag({ verification }: { verification: PassportVerification }) {
  const look = LOOK[verification];
  return (
    <View style={[styles.tag, { backgroundColor: look.bg }]}>
      <Ionicons name={look.icon} size={12} color={look.fg} />
      <Text style={[styles.tagText, { color: look.fg }]}>{look.label}</Text>
    </View>
  );
}

interface PassportRowProps {
  title: string;
  line?: string;
  verification: PassportVerification;
  /** Which section it is in, where the list mixes them. */
  section?: string;
  revoked?: boolean;
  hasFile?: boolean;
  /** Other people can see it. */
  visible?: boolean;
  onPress: () => void;
}

/** One entry or record in a passport list; tapping it opens its details. */
export function PassportRow({ title, line, verification, section, revoked, hasFile, visible, onPress }: PassportRowProps) {
  const spoken = [title, line, LOOK[verification].label, section, revoked && 'Revoked', hasFile && 'Has a private file', visible && 'Shown on your profile'];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken.filter(Boolean).join(', ')}
      accessibilityHint="Opens the details"
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, verification === 'institution_verified' && styles.verified, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {line ? <Text style={styles.line}>{line}</Text> : null}
        <View style={styles.tags}>
          <VerificationTag verification={verification} />
          {revoked ? <Badge label="Revoked" tone="error" /> : null}
          {section ? <Text style={styles.line}>{section}</Text> : null}
          {hasFile ? <Ionicons name="attach" size={16} color={Brand.textMuted} /> : null}
          {visible ? <Ionicons name="eye-outline" size={16} color={Brand.primarySoft} /> : null}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Brand.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: Spacing.one, paddingHorizontal: Spacing.two, paddingVertical: 4, borderRadius: Radius.pill },
  tagText: { fontFamily: Fonts.semibold, fontSize: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.surface,
  },
  verified: { borderColor: 'rgba(52,199,89,0.4)' },
  pressed: { opacity: 0.8 },
  text: { flex: 1, gap: Spacing.one },
  title: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  line: { ...Typography.caption, color: Brand.textMuted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two, marginTop: Spacing.one },
});
