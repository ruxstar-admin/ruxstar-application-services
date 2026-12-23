import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '@/components/ui/Badge';
import { ListRow } from '@/components/ui/ListRow';
import { Brand, Radius, Typography } from '@/constants/theme';
import { communityLine, ROLE_LABEL } from '@/features/communities/lib/roles';
import { InstitutionLogo } from '@/features/institutions/components/InstitutionRow';
import type { Community } from '@/types/community';

const ABOUT_SHOWN = 60;
const shorten = (about: string) => {
  const line = about.split('\n')[0]!.trim();
  return line.length > ABOUT_SHOWN ? `${line.slice(0, ABOUT_SHOWN - 1)}…` : line;
};

/** A rounded tile with the community's first letter. */
export function CommunityMark({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <View style={[styles.mark, { width: size, height: size }]}>
      <Text style={[styles.letter, { fontSize: size * 0.42 }]}>{name.trim().charAt(0).toUpperCase() || '#'}</Text>
    </View>
  );
}

/** A college shows its institution's logo; other communities their first letter. */
export function CommunityAvatar({ community, size = 44 }: { community: Pick<Community, 'name' | 'college'>; size?: number }) {
  return community.college ? <InstitutionLogo name={community.name} logo={community.college.logo} size={size} /> : <CommunityMark name={community.name} size={size} />;
}

export const CommunityRow = memo(function CommunityRow({ community, onPress }: { community: Community; onPress: (c: Community) => void }) {
  const line = communityLine(community);
  return (
    <ListRow
      leading={<CommunityAvatar community={community} />}
      title={community.name}
      subtitle={community.kind === 'general' && community.about ? `${line} · ${shorten(community.about)}` : line}
      right={community.myRole && community.myRole !== 'member' ? <Badge label={ROLE_LABEL[community.myRole]} tone="accent" /> : undefined}
      onPress={() => onPress(community)}
    />
  );
});

const styles = StyleSheet.create({
  mark: { borderRadius: Radius.md, backgroundColor: 'rgba(180,92,242,0.14)', alignItems: 'center', justifyContent: 'center' },
  letter: { ...Typography.bodyStrong, color: Brand.primarySoft },
});
