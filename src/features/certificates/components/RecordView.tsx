import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { DetailLine } from '@/components/ui/DetailLine';
import { ListRow } from '@/components/ui/ListRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Card, Section } from '@/features/coaching/components/Parts';
import { fileSize } from '@/features/coaching/lib/materials';
import { dayText } from '@/features/institutions/lib/institution';
import type { RecordMarks, RecordPdf, RecordSnapshot, RecordVersion } from '@/types/certificate';
import type { PostPhoto } from '@/types/social';
import { dayOf } from '../lib/certificates';
import { KINDS, marksLine, VERSION_ACTION } from '../lib/records';

function Marks({ marks }: { marks: RecordMarks }) {
  return (
    <>
      <Section title="Marks" />
      <Card>
        <Text style={styles.total}>{marksLine(marks)}</Text>
        {marks.subjects.map((s, i) => (
          <View key={`${s.name}-${i}`} style={styles.subject} accessible accessibilityLabel={`${s.name}, ${marksLine(s)}`}>
            <Text style={styles.subjectName}>{s.name}</Text>
            <Text style={styles.subjectScore}>{marksLine(s)}</Text>
          </View>
        ))}
      </Card>
    </>
  );
}

type Body = Pick<RecordSnapshot, 'kind' | 'title' | 'description' | 'issuedOn' | 'period' | 'eventOrCourse' | 'marks' | 'feedback'>;

/** What a record says to the student, the same wherever it is read: before issuing, in the passport and in a share. */
export function RecordBody({
  record,
  issuer,
  college,
  badge,
  photo,
  credentialId,
  children,
}: {
  record: Body;
  issuer: string;
  college: string;
  badge?: ReactNode;
  photo?: PostPhoto | null;
  /** None before it is issued. */
  credentialId?: string;
  /** Between the card and the facts, such as a notice. */
  children?: ReactNode;
}) {
  const kind = KINDS[record.kind];
  return (
    <>
      <Card>
        <View style={styles.head}>
          <Ionicons name={kind.icon} size={20} color={Brand.primarySoft} />
          <Text style={styles.kind}>{kind.label}</Text>
          {badge}
        </View>
        <Text style={styles.title}>{record.title}</Text>
        <Text style={styles.small}>{`${issuer} · ${college}`}</Text>
        {record.description ? <Text style={styles.body}>{record.description}</Text> : null}
      </Card>
      {children}
      {photo ? <Image source={{ uri: photo.url }} style={styles.photo} contentFit="contain" accessibilityLabel={`Picture of ${record.title}`} /> : null}
      <View style={styles.facts}>
        <DetailLine label="Issued on" value={dayOf(record.issuedOn)} />
        {record.period ? <DetailLine label="Period" value={record.period} /> : null}
        {record.eventOrCourse ? <DetailLine label="Course or event" value={record.eventOrCourse} /> : null}
        {credentialId ? <DetailLine label="Credential ID" value={credentialId} copyable /> : null}
      </View>
      {record.marks ? <Marks marks={record.marks} /> : null}
      {record.feedback ? (
        <>
          <Section title="Feedback" />
          <Text style={styles.body}>{record.feedback}</Text>
        </>
      ) : null}
    </>
  );
}

/** The record's private PDF. */
export function PdfRow({ pdf, note = 'Private', busy, onPress }: { pdf: RecordPdf; note?: string; busy: boolean; onPress: () => void }) {
  return (
    <>
      <Section title="Private PDF" />
      <ListRow
        icon="document-attach-outline"
        title={pdf.name}
        subtitle={`${fileSize(pdf.bytes)} · ${note}`}
        right={busy ? <ActivityIndicator color={Brand.primarySoft} /> : undefined}
        onPress={onPress}
      />
    </>
  );
}

/** Every version of a record, the latest first, with who changed it and why. */
export function VersionHistory({ versions }: { versions: RecordVersion[] }) {
  if (!versions.length) return null;
  return (
    <>
      <Section title="History" />
      {[...versions].reverse().map((v, i) => (
        <View key={`${v.version}-${v.action}-${i}`} style={styles.version}>
          <Text style={styles.versionTitle}>{`${VERSION_ACTION[v.action]} · version ${v.version}`}</Text>
          <Text style={styles.small}>{`${dayText(v.at)} · ${v.actor.name}`}</Text>
          {v.reason ? <Text style={styles.small}>{v.reason}</Text> : null}
          {i > 0 ? <Text style={styles.small}>{[`It said: ${v.snapshot.title}`, v.snapshot.marks ? marksLine(v.snapshot.marks) : null].filter(Boolean).join(' · ')}</Text> : null}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  kind: { ...Typography.caption, color: Brand.textMuted, flex: 1 },
  title: { ...Typography.heading, color: Brand.text },
  body: { ...Typography.body, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.md, backgroundColor: Brand.surface },
  facts: { gap: Spacing.three, padding: Spacing.one, paddingTop: Spacing.two },
  total: { ...Typography.bodyStrong, color: Brand.text },
  subject: { flexDirection: 'row', gap: Spacing.three, paddingTop: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Brand.border },
  subjectName: { ...Typography.body, fontSize: 15, color: Brand.text, flex: 1 },
  subjectScore: { ...Typography.body, fontSize: 15, color: Brand.textMuted, flexShrink: 1, textAlign: 'right' },
  version: { gap: 2, paddingVertical: Spacing.two, paddingLeft: Spacing.three, borderLeftWidth: 2, borderLeftColor: Brand.border },
  versionTitle: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
});
