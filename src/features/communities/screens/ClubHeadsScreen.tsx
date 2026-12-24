import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { PeoplePicker } from '@/features/institutions/components/PeoplePicker';
import { PersonRow } from '@/features/institutions/components/PersonRow';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CommunityService } from '@/services/community-service';
import type { Community, CommunityMember } from '@/types/community';
import type { InstitutionPerson } from '@/types/institution';
import { MAX_HEADS, toggleHead } from '../lib/roles';

/** Enough pages of a club's members to find all of its admins. */
const MAX_PAGES = 10;

const personOf = (m: CommunityMember): InstitutionPerson => ({ id: m.id, name: m.name, username: m.username, avatarUrl: m.avatarUrl ?? null });

async function clubAndHeads(token: string, id: string): Promise<{ club: Community; heads: InstitutionPerson[] }> {
  const club = await CommunityService.get(token, id);
  const heads: InstitutionPerson[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const { items, nextCursor } = await CommunityService.members(token, id, cursor);
    heads.push(...items.filter((m) => m.role === 'admin').map(personOf));
    if (!nextCursor) break;
    cursor = nextCursor;
  }
  return { club, heads };
}

function Form({ club, current }: { club: Community; current: InstitutionPerson[] }) {
  const router = useRouter();
  const token = useAuthToken();
  const [heads, setHeads] = useState(current);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const changed = heads.length !== current.length || heads.some((h) => !current.some((c) => c.id === h.id));

  const save = async () => {
    setSaving(true);
    setFailure(null);
    const userIds = heads.map((h) => h.id);
    try {
      await withActionKey('club-heads', { id: club.id, userIds }, (idempotencyKey) => CommunityService.setHeads(token, club.id, userIds, { idempotencyKey }));
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer title="Club heads" footer={<PrimaryButton label="Save heads" onPress={save} loading={saving} disabled={!changed || heads.length === 0} />}>
      <Text style={styles.lead}>
        {`Heads run ${club.name} as its admins: they post, run its events and choose who else can post. Choose 1 to ${MAX_HEADS} of ${club.parent?.name ?? 'the college'}’s linked students or representatives. Anyone you take off stays a member while they still belong to the college.`}
      </Text>
      {heads.map((h) => (
        <PersonRow key={h.id} person={h} lines={[]} right={<TextLink muted label="Take off" onPress={() => setHeads((prev) => toggleHead(prev, h))} />} />
      ))}
      {heads.length === 0 ? <Text style={styles.warning}>A club needs at least one head.</Text> : null}
      {heads.length < MAX_HEADS ? <PrimaryButton label="Add a head" variant="outline" onPress={() => setPicking(true)} /> : null}
      {failure ? <ErrorBanner message={failure} /> : null}

      {club.institutionId ? (
        <PeoplePicker
          visible={picking}
          institutionId={club.institutionId}
          title="Add a head"
          withReps
          chosen={heads.map((h) => h.id)}
          onPick={(person) => {
            setHeads((prev) => toggleHead(prev, person));
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </ScreenContainer>
  );
}

/** A club's college's verified representatives choose who heads it. */
export function ClubHeadsScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useAsyncResource(() => clubAndHeads(token, id), id);
  return data.data ? (
    <Form club={data.data.club} current={data.data.heads} />
  ) : (
    <ScreenContainer title="Club heads">
      <AsyncBoundary loading={data.loading} error={data.error} hasData={false} onRetry={data.reload}>
        <View />
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  warning: { ...Typography.caption, color: Brand.warning, paddingHorizontal: Spacing.one },
});
