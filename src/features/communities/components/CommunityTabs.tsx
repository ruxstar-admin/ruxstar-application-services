import { type ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Fact, Facts, Section } from '@/features/coaching/components/Parts';
import { EVENT_STATUS, dayText, placeLine, timeText } from '@/features/events/lib/events';
import { ManageSection } from '@/features/institutions/components/ManageSection';
import { PersonRow } from '@/features/institutions/components/PersonRow';
import { POSITION_LABEL } from '@/features/institutions/lib/ambassadors';
import { TYPE_LABEL, countLabel } from '@/features/institutions/lib/institution';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { CommunityService } from '@/services/community-service';
import { CommunityEventsService } from '@/services/events-service';
import type { Community } from '@/types/community';
import type { CommunityEventCard } from '@/types/events';
import { canProposeClub, canStartClub, membersLabel, runsEvents, seesClubProposals } from '../lib/roles';
import { CommunityRow } from './CommunityRow';

type TabProps = { community: Community; header: ReactElement; onRefresh: () => void };

function EventRow({ event, runs, onPress }: { event: CommunityEventCard; runs: boolean; onPress: () => void }) {
  const status = EVENT_STATUS[event.status];
  const badge = event.status !== 'live' ? status : event.visibility === 'members' ? { label: 'Members only', tone: 'neutral' as const } : null;
  return (
    <ListRow
      icon="calendar-outline"
      title={event.title}
      subtitle={[`${dayText(event.startsAt)} · ${timeText(event.startsAt)}`, placeLine(event), event.free ? 'Free' : null].filter(Boolean).join(' · ')}
      right={badge && (runs || event.status !== 'draft') ? <Badge label={badge.label} tone={badge.tone} /> : undefined}
      onPress={onPress}
    />
  );
}

/** Its events, upcoming first. Its admins and posters make new ones and open theirs to run them. */
export function EventsTab({ community, header, onRefresh }: TabProps) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated(() => CommunityEventsService.list(token, community.id));
  useRefetchOnFocus(list.refresh);
  const runs = runsEvents(community.myRole);
  const open = (e: CommunityEventCard) =>
    runs
      ? router.push({ pathname: '/(customer)/community/[id]/events/[eventId]', params: { id: community.id, eventId: e.id } })
      : router.push({ pathname: '/(customer)/events/[id]', params: { id: e.id } });

  return (
    <FlatList
      data={list.items}
      keyExtractor={(e) => e.id}
      renderItem={({ item }) => <EventRow event={item} runs={runs} onPress={() => open(item)} />}
      ListHeaderComponent={
        <View>
          {header}
          {runs ? (
            <View style={styles.action}>
              <PrimaryButton label="New event" onPress={() => router.push({ pathname: '/(customer)/community/[id]/events/new', params: { id: community.id } })} />
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        list.loading ? (
          <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
        ) : list.error ? (
          <EmptyState icon="cloud-offline-outline" title="Could not load its events" actionLabel="Try again" onAction={list.retry} />
        ) : (
          <EmptyState
            icon="calendar-outline"
            title="No events yet"
            message={runs ? 'Make one. It’s a draft until you publish it.' : 'Its admins haven’t put any on yet.'}
          />
        )
      }
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl
          refreshing={list.refreshing}
          onRefresh={() => {
            onRefresh();
            list.refresh();
          }}
          tintColor={Brand.primarySoft}
        />
      }
    />
  );
}

/** A college's clubs, newest first. Its verified representatives start them. */
export function ClubsTab({ community, header, onRefresh }: TabProps) {
  const router = useRouter();
  const token = useAuthToken();
  const list = usePaginated((cursor) => CommunityService.clubs(token, community.id, cursor));
  useRefetchOnFocus(list.refresh);
  const open = (c: Community) => router.push({ pathname: '/(customer)/community/[id]', params: { id: c.id } });

  return (
    <FlatList
      data={list.items}
      keyExtractor={(c) => c.id}
      renderItem={({ item }) => <CommunityRow community={item} onPress={open} />}
      ListHeaderComponent={
        <View>
          {header}
          {canStartClub(community) ? (
            <View style={styles.action}>
              <PrimaryButton label="Start a club" variant="outline" onPress={() => router.push({ pathname: '/(customer)/community/new', params: { college: community.id } })} />
            </View>
          ) : canProposeClub(community) ? (
            <View style={styles.action}>
              <PrimaryButton label="Propose a club" variant="outline" onPress={() => router.push({ pathname: '/(customer)/community/new', params: { propose: community.id } })} />
            </View>
          ) : null}
          {seesClubProposals(community) ? (
            <ListRow
              icon="bulb-outline"
              title="Club proposals"
              subtitle={canStartClub(community) ? 'Clubs its students want, for you to answer' : 'Clubs you proposed, and their answers'}
              onPress={() => router.push({ pathname: '/(customer)/community/[id]/club-proposals', params: { id: community.id } })}
            />
          ) : null}
          <Text style={styles.note}>Clubs are for its students and representatives.</Text>
        </View>
      }
      ListEmptyComponent={
        list.loading ? (
          <ActivityIndicator color={Brand.primarySoft} style={styles.footer} />
        ) : list.error ? (
          <EmptyState icon="cloud-offline-outline" title="Could not load its clubs" actionLabel="Try again" onAction={list.retry} />
        ) : (
          <EmptyState icon="people-outline" title="No clubs yet" />
        )
      }
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={Brand.primarySoft} style={styles.footer} /> : null}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl
          refreshing={list.refreshing}
          onRefresh={() => {
            onRefresh();
            list.refresh();
          }}
          tintColor={Brand.primarySoft}
        />
      }
    />
  );
}

/** Tabs with no list of their own: the header, then `children`, pulled to refresh the community. */
function Plain({ header, onRefresh, children }: { header: ReactElement; onRefresh: () => void; children: ReactElement }) {
  return (
    <FlatList
      data={[]}
      renderItem={null}
      ListHeaderComponent={header}
      ListFooterComponent={children}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} tintColor={Brand.primarySoft} />}
    />
  );
}

/** What it is, its college or the college it belongs to, and who is in it. */
export function AboutTab({ community, header, onRefresh }: TabProps) {
  const router = useRouter();
  const college = community.college;
  return (
    <Plain header={header} onRefresh={onRefresh}>
      <View style={styles.about}>
        {community.about ? <Text style={styles.body}>{community.about}</Text> : <Text style={styles.note}>No description yet.</Text>}
        {college ? (
          <Facts>
            <Fact icon="school-outline" title={TYPE_LABEL[college.type]} detail={college.city} />
            <Fact icon="people-outline" title={countLabel(college.studentCount, 'linked student', 'linked students')} detail="Checked by its representatives" />
            <Fact icon="albums-outline" title={countLabel(college.clubCount, 'club', 'clubs')} />
          </Facts>
        ) : null}
        {community.parent ? (
          <ListRow
            icon="school-outline"
            title={community.parent.name}
            subtitle="Its college. Only its students and representatives can join this club."
            onPress={() => router.push({ pathname: '/(customer)/community/[id]', params: { id: community.parent!.id } })}
          />
        ) : null}
        {college && college.status === 'verified' ? (
          <>
            <Section title="Campus ambassadors" />
            {community.ambassadors.map((a) => (
              <PersonRow
                key={a.position}
                person={a.user}
                lines={[POSITION_LABEL[a.position]]}
                onPress={a.user.username ? () => router.push({ pathname: '/(customer)/user/[id]', params: { id: a.user.username! } }) : undefined}
              />
            ))}
            {college.me.representative === 'verified' || college.me.student === 'active' ? (
              <ListRow
                icon="star-outline"
                title={community.ambassadors.length ? 'All ambassador positions' : 'No ambassadors yet'}
                subtitle={college.me.representative === 'verified' ? 'Approve applications, or pick a student' : 'Apply, or see your application'}
                onPress={() => router.push({ pathname: '/(customer)/community/college/[id]/ambassadors', params: { id: college.institutionId } })}
              />
            ) : !community.ambassadors.length ? (
              <Text style={styles.note}>None yet. Its linked students can apply.</Text>
            ) : null}
          </>
        ) : null}
        <Section title="Members" />
        <ListRow
          icon="people-outline"
          title={membersLabel(community.memberCount)}
          subtitle={community.myRole === 'admin' ? 'Who can post, and removing people' : 'See who is in it'}
          onPress={() => router.push({ pathname: '/(customer)/community/members/[id]', params: { id: community.id } })}
        />
      </View>
    </Plain>
  );
}

/** A college's representatives run it from here: join requests, students, representatives, the page, and its money. */
export function ManageTab({ community, header, onRefresh }: TabProps) {
  const college = community.college;
  return (
    <Plain header={header} onRefresh={onRefresh}>
      {college ? <ManageSection institution={{ id: college.institutionId, status: college.status, me: college.me }} communityId={community.id} /> : <View />}
    </Plain>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: Spacing.three, paddingBottom: 120 },
  action: { paddingBottom: Spacing.two },
  footer: { paddingVertical: Spacing.three },
  about: { gap: Spacing.three },
  body: { ...Typography.body, color: Brand.text },
  note: { ...Typography.caption, color: Brand.textMuted, paddingBottom: Spacing.two },
});
