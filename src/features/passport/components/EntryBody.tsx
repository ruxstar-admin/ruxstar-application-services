import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '@/components/ui/Badge';
import { DetailLine } from '@/components/ui/DetailLine';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card } from '@/features/coaching/components/Parts';
import { openLink } from '@/lib/open-link';
import type { PublicPassportEntry } from '@/types/passport';
import { periodText, SECTIONS } from '../lib/passport';
import { VerificationTag } from './PassportRow';

/** Everything an entry says, on your own details screen and on one someone shares. */
export function EntryBody({ entry }: { entry: PublicPassportEntry }) {
  const [linkFailed, setLinkFailed] = useState(false);
  const section = SECTIONS[entry.section];
  const period = periodText(entry);
  const link = entry.url;
  return (
    <>
      <Card>
        <Text style={styles.title}>{entry.title}</Text>
        <VerificationTag verification={entry.verification} />
        {entry.description ? <Text style={styles.body}>{entry.description}</Text> : null}
        {entry.tags.length ? (
          <View style={styles.tags}>
            {entry.tags.map((t) => (
              <Badge key={t} label={t} tone="accent" />
            ))}
          </View>
        ) : null}
      </Card>
      <View style={styles.facts}>
        <DetailLine label="Section" value={section.label} />
        {entry.organization ? <DetailLine label={section.fields.organization} value={entry.organization} /> : null}
        {entry.subtitle ? <DetailLine label={section.fields.subtitle.split(',')[0]} value={entry.subtitle} /> : null}
        {period ? <DetailLine label="When" value={period} /> : null}
        {link ? (
          <View style={styles.link}>
            <DetailLine label="Link" value={link} />
            <TextLink label="Open link" onPress={() => void openLink(link).then((ok) => setLinkFailed(!ok))} />
          </View>
        ) : null}
      </View>
      {linkFailed ? <ErrorBanner message="That link could not be opened." /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  title: { ...Typography.heading, color: Brand.text },
  body: { ...Typography.body, color: Brand.text },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  facts: { gap: Spacing.three, padding: Spacing.one, paddingTop: Spacing.two },
  link: { gap: Spacing.one },
});
