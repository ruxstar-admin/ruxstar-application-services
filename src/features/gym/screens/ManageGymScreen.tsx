import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { VenuePhotos, PHOTO_ASPECT, PHOTO_SIDE } from '@/features/halls/components/VenuePhotos';
import { toUploadJpeg } from '@/features/profile/lib/profile-photo';
import { hoursText } from '@/features/turf/lib/turf';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { VendorGymService } from '@/services/gym-service';
import type { GymPhoto, VendorGym } from '@/types/gym';
import { GYM_STATUS, planName, planPriceText } from '../lib/gym';

/** The API keeps up to this many per gym. */
const MAX_PHOTOS = 10;

type Icon = keyof typeof Ionicons.glyphMap;

/** Without `onPress`, as on a gym Ruxstar suspended, it only shows. */
function Row({ icon, title, subtitle, badge, onPress }: { icon: Icon; title: string; subtitle: string; badge?: string; onPress?: () => void }) {
  const label = [title, subtitle, badge].filter(Boolean).join('. ');
  const body = (
    <>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={22} color={Brand.primarySoft} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.small}>{subtitle}</Text>
      </View>
      {badge ? <Badge label={badge} tone="warning" /> : null}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={Brand.textFaint} /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View style={styles.row} accessible accessibilityLabel={label}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

function Dashboard({ gym, setGym, reload, fresh }: { gym: VendorGym; setGym: (g: VendorGym) => void; reload: () => void; fresh: boolean }) {
  const router = useRouter();
  const token = useAuthToken();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [dropping, setDropping] = useState<GymPhoto | null>(null);
  const status = GYM_STATUS[gym.status];
  const draft = gym.status === 'draft';
  const open = gym.status !== 'suspended';
  const go = (pathname: '/(vendor)/gyms/[id]/edit' | '/(vendor)/gyms/[id]/plans' | '/(vendor)/gyms/[id]/trainers') => router.push({ pathname, params: { id: gym.id } });

  const run = async (name: string, action: () => Promise<VendorGym>) => {
    setBusy(name);
    setFailure(null);
    try {
      setGym(await action());
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
      reload();
    } finally {
      setBusy(null);
    }
  };

  const addPhoto = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 1 });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    void run('photo', async () => VendorGymService.addPhoto(token, gym.id, await toUploadJpeg(asset, PHOTO_SIDE, PHOTO_ASPECT)));
  };

  const dropPhoto = async () => {
    const photo = dropping;
    setDropping(null);
    if (photo) await run('photo', () => VendorGymService.removePhoto(token, gym.id, photo.id));
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await VendorGymService.remove(token, gym.id);
      Feedback.success();
      setDeleting(false);
      router.back();
    } catch (err) {
      Feedback.error();
      setDeleting(false);
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const footer = draft ? (
    <PrimaryButton
      label="Publish gym"
      loading={busy === 'publish'}
      disabled={gym.missing.length > 0}
      onPress={() => run('publish', () => withActionKey('gym-publish', gym.id, (idempotencyKey) => VendorGymService.publish(token, gym.id, { idempotencyKey })))}
    />
  ) : gym.status === 'live' ? (
    <PrimaryButton label="Open the desk" variant="outline" onPress={() => router.push({ pathname: '/(customer)/gym-desk/[id]', params: { id: gym.id } })} />
  ) : null;

  return (
    <ScreenContainer title="Gym" footer={footer}>
      {fresh && draft ? <Notice tone="success" text="Saved as a draft. Add photos and put a plan on sale, then publish." /> : null}

      <View style={styles.head}>
        <View style={styles.rowText}>
          <Text style={styles.title}>{gym.name}</Text>
          <Text style={styles.small}>{[gym.venue.address, gym.venue.city].join(', ')}</Text>
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>

      {gym.suspension ? <Notice tone="error" text={`Ruxstar suspended this gym: ${gym.suspension.reason} Memberships not started yet were refunded.`} /> : null}
      {gym.womenOnly ? <Notice text="Women only: only women can join." /> : null}

      {draft && gym.missing.length ? (
        <View style={styles.note}>
          <Ionicons name="list-outline" size={20} color={Brand.warning} />
          <View style={styles.missing}>
            <Text style={styles.noteStrong}>Before you can publish</Text>
            {gym.missing.map((m) => (
              <Text key={m} style={styles.noteText}>{`• ${m}`}</Text>
            ))}
          </View>
        </View>
      ) : null}

      <Section title={`Photos (${gym.photos.length} of ${MAX_PHOTOS})`} />
      <VenuePhotos photos={gym.photos} name={gym.name} editable={open} busy={busy === 'photo'} max={MAX_PHOTOS} onAdd={addPhoto} onRemove={setDropping} />
      <Text style={styles.small}>The first photo is the cover people see in the list.</Text>

      <Section title="Opening hours" />
      <Text style={styles.text}>{gym.hours.length ? hoursText(gym.hours) : 'Not set yet'}</Text>
      {gym.facilities.length ? <Text style={styles.small}>{gym.facilities.map((f) => f.name).join(' · ')}</Text> : null}

      <Section title="Plans" />
      {gym.plans.length ? (
        <View style={styles.rows}>
          {gym.plans.map((p) => (
            <Row
              key={p.kind}
              icon={p.kind === 'trial' ? 'sparkles-outline' : p.kind === 'day_pass' ? 'today-outline' : 'calendar-outline'}
              title={planName(p)}
              subtitle={`${planPriceText(p)}${p.freezeDays ? ` · ${p.freezeDays} freeze days` : ''}`}
              badge={p.enabled ? undefined : 'Off sale'}
              onPress={open ? () => go('/(vendor)/gyms/[id]/plans') : undefined}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.small}>Month plans, a day pass and a trial, each with its price. Put at least one on sale.</Text>
      )}
      {open ? <TextLink label={gym.plans.length ? 'Change plans and prices' : 'Set up plans'} onPress={() => go('/(vendor)/gyms/[id]/plans')} /> : null}

      <Section title="Trainers" />
      {gym.trainers.length ? (
        <Text style={styles.text}>{gym.trainers.map((t) => (t.speciality ? `${t.name} (${t.speciality})` : t.name)).join(' · ')}</Text>
      ) : (
        <Text style={styles.small}>Optional. People like to see who’ll train them.</Text>
      )}
      {open ? <TextLink label={gym.trainers.length ? 'Change trainers' : 'Add trainers'} onPress={() => go('/(vendor)/gyms/[id]/trainers')} /> : null}

      <Section title="More" />
      <View style={styles.rows}>
        {open ? (
          <Row icon="create-outline" title="Edit details" subtitle="Name, address, map pin, facilities, hours and who it’s for" onPress={() => go('/(vendor)/gyms/[id]/edit')} />
        ) : null}
        {draft ? null : (
          <Row
            icon="people-outline"
            title="Members"
            subtitle={`${gym.members.active} active · ${gym.members.upcoming} starting`}
            onPress={() => router.push({ pathname: '/(customer)/gym-desk/[id]/members', params: { id: gym.id } })}
          />
        )}
        <Row
          icon="person-add-outline"
          title="Gym team"
          subtitle="Invite staff to check members in, see members and cancel before a start"
          onPress={() => router.push({ pathname: '/(vendor)/businesses/[id]/team', params: { id: gym.business.id } })}
        />
      </View>

      {failure ? <ErrorBanner message={failure} /> : null}

      {draft ? <TextLink muted label="Delete this draft" onPress={() => setDeleting(true)} /> : null}

      <ConfirmSheet
        visible={deleting}
        title="Delete this draft?"
        message={`${gym.name}, its photos, plans and trainers will be deleted. This can’t be undone.`}
        confirmLabel="Delete"
        loading={busy === 'delete'}
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
      <ConfirmSheet visible={!!dropping} title="Remove this photo?" message="People won’t see it any more." confirmLabel="Remove" onConfirm={dropPhoto} onCancel={() => setDropping(null)} />
    </ScreenContainer>
  );
}

/** An owner's gym: photos, publishing, plans and trainers, and links to its desk, members and team. */
export function ManageGymScreen() {
  const token = useAuthToken();
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { data, loading, error, reload, setData } = useAsyncResource(() => VendorGymService.get(token, id), `gym|${id}`);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  return data ? (
    <Dashboard gym={data} setGym={setData} reload={reload} fresh={fresh === '1'} />
  ) : (
    <ScreenContainer title="Gym">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={5}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  head: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  title: { ...Typography.title, color: Brand.text },
  text: { ...Typography.body, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  note: { flexDirection: 'row', gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surfaceAlt },
  noteText: { ...Typography.caption, fontSize: 14, color: Brand.text, flex: 1 },
  noteStrong: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text },
  missing: { flex: 1, gap: 2 },
  rows: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  rowIcon: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(180,92,242,0.14)' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
});
