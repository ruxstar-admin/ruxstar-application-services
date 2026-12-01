import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '@/components/ui/Badge';
import { ListRow } from '@/components/ui/ListRow';
import { Brand, Radius, Typography } from '@/constants/theme';
import { membersLabel, ROLE_LABEL } from '@/features/communities/lib/roles';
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

export const CommunityRow = memo(function CommunityRow({ community, onPress }: { community: Community; onPress: (c: Community) => void }) {
  return (
    <ListRow
      leading={<CommunityMark name={community.name} />}
      title={community.name}
      subtitle={community.about ? `${membersLabel(community.memberCount)} · ${shorten(community.about)}` : membersLabel(community.memberCount)}
      right={community.myRole && community.myRole !== 'member' ? <Badge label={ROLE_LABEL[community.myRole]} tone="accent" /> : undefined}
      onPress={() => onPress(community)}
    />
  );
});

const styles = StyleSheet.create({
  mark: { borderRadius: Radius.md, backgroundColor: 'rgba(180,92,242,0.14)', alignItems: 'center', justifyContent: 'center' },
  letter: { ...Typography.bodyStrong, color: Brand.primarySoft },
});
