import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/components/ui/Badge';
import { Brand, Fonts, Radius, Spacing, Typography } from '@/constants/theme';
import { canOpen } from '@/features/vendor/hooks/use-vendor-businesses';
import { moduleInfo, statusOf } from '@/features/vendor/lib/business-modules';
import { setupLine } from '@/features/vendor/lib/setup';
import { businessLinks, type BusinessLink } from '@/features/vendor/lib/vendor-links';
import { Feedback } from '@/lib/haptics';
import type { Business } from '@/types/business';

interface BusinessCardProps {
  business: Business;
  /** Its module is switched off and open to this person only as a tester or Ruxstar staff. */
  beta?: boolean;
  busy: boolean;
  onPress: () => void;
  onToggle: (open: boolean) => void;
  onLink: (link: BusinessLink) => void;
  onMore: () => void;
}

function CardLink({ label, name, onPress }: { label: string; name: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${label}, ${name}`}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

/** A business in the portal's grid: cover, status, name, shortcuts, and an Open switch when it can open. A draft goes on with its setup. */
export function BusinessCard({ business, beta = false, busy, onPress, onToggle, onLink, onMore }: BusinessCardProps) {
  const info = moduleInfo(business.module);
  const status = statusOf(business);
  const cover = business.photos[0];
  const switchable = canOpen(business);
  const place = business.location?.city;
  const subtitle = business.status === 'draft' ? setupLine(business) : [info.label, place].filter(Boolean).join(' · ');

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${business.name}, ${status.label}`}
        onPress={() => {
          Feedback.tap();
          onPress();
        }}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={styles.coverWrap}>
          {cover ? (
            <Image source={{ uri: cover.url }} style={styles.cover} contentFit="cover" transition={150} />
          ) : (
            <View style={[styles.cover, styles.coverEmpty]}>
              <Ionicons name={info.icon} size={32} color={Brand.textMuted} />
            </View>
          )}
          <View style={styles.badge}>
            {switchable ? null : <Badge label={status.label} tone={status.tone} />}
            {beta ? <Badge label="Beta" tone="accent" /> : null}
          </View>
        </View>
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={2}>
            {business.name}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      </Pressable>
      <View style={styles.links}>
        {business.status === 'draft' ? (
          <CardLink label="Resume setup" name={business.name} onPress={onPress} />
        ) : (
          <>
            {businessLinks(business).map((l) => (
              <CardLink key={l.label} label={l.label} name={business.name} onPress={() => onLink(l)} />
            ))}
            <CardLink label="More" name={business.name} onPress={onMore} />
          </>
        )}
      </View>
      {switchable ? (
        <View style={styles.toggle}>
          <Text style={[styles.toggleText, business.open && styles.openText]}>{business.open ? 'Open' : 'Closed'}</Text>
          {busy ? <ActivityIndicator size="small" color={Brand.textMuted} /> : null}
          <Switch
            value={business.open}
            onValueChange={onToggle}
            disabled={busy}
            trackColor={{ false: Brand.disabled, true: Brand.success }}
            thumbColor={Brand.text}
            accessibilityLabel={`${business.name} open`}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48%',
    borderRadius: Radius.lg,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.7 },
  open: { flexGrow: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one, paddingHorizontal: Spacing.two, paddingBottom: Spacing.three },
  link: { minHeight: 36, justifyContent: 'center', paddingHorizontal: Spacing.two + 2, borderRadius: Radius.pill, backgroundColor: Brand.surfaceAlt },
  linkText: { ...Typography.caption, fontFamily: Fonts.semibold, color: Brand.text },
  coverWrap: { position: 'relative' },
  cover: { width: '100%', aspectRatio: 4 / 3, backgroundColor: Brand.surfaceAlt },
  coverEmpty: { alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: Spacing.two, left: Spacing.two, flexDirection: 'row', gap: Spacing.one },
  body: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.three, gap: 2, flexGrow: 1 },
  name: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  subtitle: { ...Typography.caption, fontSize: 12, color: Brand.textMuted },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderTopWidth: 1,
    borderTopColor: Brand.border,
  },
  toggleText: { flex: 1, ...Typography.caption, fontFamily: Fonts.semibold, color: Brand.textMuted },
  openText: { color: Brand.success },
});
