import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '@/components/ui/Badge';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import type { HallVisit } from '@/types/halls';
import { VISIT_STATUS, visitWhen } from '../lib/halls';

/** A site visit: where and when, what was asked, the venue's answer; the actions go underneath. */
export function VisitCard({ visit, viewer, children }: { visit: HallVisit; viewer: 'customer' | 'desk'; children?: ReactNode }) {
  const status = VISIT_STATUS[visit.status];
  const moved = visit.status === 'accepted' && (visit.date !== visit.asked.date || visit.from !== visit.asked.from || visit.to !== visit.asked.to);
  const title = viewer === 'customer' ? visit.venue.name : visit.customer.name;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <Badge label={status.label} tone={status.tone} />
      </View>
      <Text style={styles.when}>{visitWhen(visit.date, visit.from, visit.to)}</Text>
      {moved ? <Text style={styles.muted}>{`${viewer === 'customer' ? 'You asked for' : 'Asked for'} ${visitWhen(visit.asked.date, visit.asked.from, visit.asked.to)}`}</Text> : null}
      {viewer === 'desk' ? <Text style={styles.muted}>{`${visit.customer.phone} · ${visit.venue.name}`}</Text> : null}
      {visit.message ? <Text style={styles.muted}>{visit.message}</Text> : null}
      {visit.note ? <Text style={styles.note}>{viewer === 'customer' ? `The venue: ${visit.note}` : `Your note: ${visit.note}`}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.one, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, justifyContent: 'space-between' },
  title: { ...Typography.bodyStrong, fontSize: 16, color: Brand.text, flexShrink: 1 },
  when: { ...Typography.body, fontSize: 15, color: Brand.text },
  muted: { ...Typography.caption, color: Brand.textMuted },
  note: { ...Typography.caption, color: Brand.text },
});
