import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { CommunityService } from '@/services/community-service';
import { InstitutionService } from '@/services/institution-service';

const NAME_MIN = 3;
const NAME_MAX = 60;
const ABOUT_MAX = 500;

/**
 * Start a community (you become its admin), or with `id`, change its name and about as its admin. With `college` (its
 * college community) or `institution`, a verified representative starts a club there.
 */
export function CommunityFormScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id, institution, college } = useLocalSearchParams<{ id?: string; institution?: string; college?: string }>();
  const club = !!(college || institution);
  const editing = !!id;
  const existing = useAsyncResource(() => (id ? CommunityService.get(token, id) : Promise.resolve(null)), id);

  const [name, setName] = useState<string | null>(null);
  const [about, setAbout] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [failure, setFailure] = useState<string | null>(null);

  const nameShown = name ?? existing.data?.name ?? '';
  const aboutShown = about ?? existing.data?.about ?? '';
  const ready = nameShown.trim().length >= NAME_MIN && (!editing || name !== null || about !== null);

  const submit = async () => {
    setSaving(true);
    setFailure(null);
    setNameError(undefined);
    try {
      if (id) {
        await CommunityService.update(token, id, {
          ...(name !== null ? { name: name.trim() } : {}),
          ...(about !== null ? { about: about.trim() } : {}),
        });
        Feedback.success();
        router.back();
      } else {
        const body = { name: nameShown.trim(), about: aboutShown.trim() };
        const made = college
          ? await withActionKey('community-club', { college, body }, (idempotencyKey) => CommunityService.startClub(token, college, body, { idempotencyKey }))
          : institution
            ? await withActionKey('institution-club', { institution, body }, (idempotencyKey) => InstitutionService.startClub(token, institution, body, { idempotencyKey }))
            : await withActionKey('community-create', body, (idempotencyKey) => CommunityService.create(token, body, { idempotencyKey }));
        Feedback.success();
        router.replace({ pathname: '/(customer)/community/[id]', params: { id: made.id } });
      }
    } catch (err) {
      Feedback.error();
      if (err instanceof ApiError && err.code === 'COMMUNITY_NAME_TAKEN') setNameError(err.message || 'A community with a name like that already exists.');
      else setFailure(err instanceof ApiError && err.status < 500 && err.message ? err.message : 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer
      title={editing ? 'Edit community' : club ? 'Start a club' : 'Start a community'}
      footer={<PrimaryButton label={editing ? 'Save' : club ? 'Start club' : 'Start community'} onPress={submit} disabled={!ready} loading={saving} />}
    >
      <AsyncBoundary loading={editing && existing.loading && !existing.data} error={existing.error} hasData={!editing || !!existing.data} onRetry={existing.reload}>
        {!editing ? (
          <Text style={styles.lead}>
            {club
              ? 'Anyone can read it; only the institution’s linked students and representatives can join. You are its admin: you choose who else can post.'
              : 'Anyone can find it, read it and join. You are its admin: you choose who else can post.'}
          </Text>
        ) : null}
        <InputField
          label="Name"
          value={nameShown}
          onChangeText={(value) => {
            setName(value);
            setNameError(undefined);
          }}
          maxLength={NAME_MAX}
          error={nameError}
          hint={editing ? 'Its link stays as it was made.' : 'No two communities can have names that read the same.'}
          autoFocus={!editing}
        />
        <InputField
          label="About"
          value={aboutShown}
          onChangeText={setAbout}
          maxLength={ABOUT_MAX}
          multiline
          showCount
          placeholder="What is it for, and who should join?"
        />
        {failure ? <ErrorBanner message={failure} onRetry={submit} /> : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
});
