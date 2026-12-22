import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Badge } from '@/components/ui/Badge';
import { ListRow } from '@/components/ui/ListRow';
import { Brand, Radius, Typography } from '@/constants/theme';
import type { InstitutionCard } from '@/types/institution';
import type { PostPhoto } from '@/types/social';
import { cardLine, INSTITUTION_STATUS } from '../lib/institution';

/** The institution's logo on a rounded tile, or its first letter. */
export function InstitutionLogo({ name, logo, size = 44 }: { name: string; logo: PostPhoto | null; size?: number }) {
  const uri = logo ? (logo.smaller?.find((s) => s.width >= size * 2)?.url ?? logo.url) : null;
  return (
    <View style={[styles.mark, { width: size, height: size }]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={uri} accessibilityLabel={`${name} logo`} />
      ) : (
        <Text style={[styles.letter, { fontSize: size * 0.42 }]}>{name.trim().charAt(0).toUpperCase() || '#'}</Text>
      )}
    </View>
  );
}

/** One institution in a list. `note` replaces its type and city line; `badge` overrides the status badge. */
export const InstitutionRow = memo(function InstitutionRow({
  institution,
  note,
  badge,
  onPress,
}: {
  institution: InstitutionCard;
  note?: string;
  badge?: { label: string; tone: 'neutral' | 'accent' | 'success' | 'warning' | 'error' };
  onPress: (i: InstitutionCard) => void;
}) {
  const status = badge ?? (institution.status === 'verified' ? undefined : INSTITUTION_STATUS[institution.status]);
  return (
    <ListRow
      leading={<InstitutionLogo name={institution.name} logo={institution.logo} />}
      title={institution.name}
      subtitle={note ?? cardLine(institution)}
      right={status ? <Badge label={status.label} tone={status.tone} /> : undefined}
      onPress={() => onPress(institution)}
    />
  );
});

const styles = StyleSheet.create({
  mark: { borderRadius: Radius.md, overflow: 'hidden', backgroundColor: 'rgba(180,92,242,0.14)', alignItems: 'center', justifyContent: 'center' },
  letter: { ...Typography.bodyStrong, color: Brand.primarySoft },
});
