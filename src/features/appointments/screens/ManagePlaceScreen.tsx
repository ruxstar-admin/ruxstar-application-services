import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { ShopCover } from '@/features/pod/components/ShopCover';
import { toUploadJpeg } from '@/features/profile/lib/profile-photo';
import { GROUND_STATUS, hoursText } from '@/features/turf/lib/turf';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { vendorAppointmentsOf } from '@/services/appointment-service';
import type { ApptModule, PlacePhoto, VendorPlace } from '@/types/appointments';
import { AMENITY, AUDIENCE, WORDS, doneByText, durationText, staffText } from '../lib/appointments';

/** Photos are 16:9 like the cover; the API keeps them within 1440 px. */
const PHOTO_SIDE = 1440;
const PHOTO_ASPECT = 16 / 9;
const MAX_PHOTOS = 8;

type Icon = keyof typeof Ionicons.glyphMap;

/** Without `onPress`, as on a place Ruxstar took down, it only shows. */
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

function Photos({ place, busy, onAdd, onRemove }: { place: VendorPlace; busy: boolean; onAdd: () => void; onRemove: (p: PlacePhoto) => void }) {
  const open = place.status !== 'removed';
  return (
    <View style={styles.photos}>
      {place.photos.map((p, i) => (
        <View key={p.id} style={styles.thumb}>
          <ShopCover photo={{ ...p, smaller: [] }} name={place.name} width={160} style={styles.thumbImage} />
          {i === 0 ? <Text style={styles.cover}>Cover</Text> : null}
          {open ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} hitSlop={8} onPress={() => onRemove(p)} style={styles.remove}>
              <Ionicons name="close" size={16} color={Brand.text} />
            </Pressable>
          ) : null}
        </View>
      ))}
      {open && place.photos.length < MAX_PHOTOS ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Add a photo" disabled={busy} onPress={onAdd} style={({ pressed }) => [styles.thumb, styles.add, pressed && styles.pressed]}>
          {busy ? <ActivityIndicator color={Brand.primarySoft} /> : <Ionicons name="camera-outline" size={24} color={Brand.primarySoft} />}
          <Text style={styles.small}>{busy ? 'Uploading' : 'Add photo'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Dashboard({ module, place, setPlace, reload, fresh }: { module: ApptModule; place: VendorPlace; setPlace: (p: VendorPlace) => void; reload: () => void; fresh: boolean }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const api = vendorAppointmentsOf(module);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [dropping, setDropping] = useState<PlacePhoto | null>(null);
  const status = GROUND_STATUS[place.status];
  const draft = place.status === 'draft';
  const open = place.status !== 'removed';
  const editStaff = (staffId?: string) =>
    router.push({ pathname: '/(vendor)/places/[module]/[id]/staff', params: { module, id: place.id, ...(staffId ? { staffId } : {}) } });
  const editService = (serviceId?: string) =>
    router.push({ pathname: '/(vendor)/places/[module]/[id]/service', params: { module, id: place.id, ...(serviceId ? { serviceId } : {}) } });

  const run = async (name: string, action: () => Promise<VendorPlace>) => {
    setBusy(name);
    setFailure(null);
    try {
      setPlace(await action());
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
    void run('photo', async () => api.addPhoto(token, place.id, await toUploadJpeg(asset, PHOTO_SIDE, PHOTO_ASPECT)));
  };

  const dropPhoto = async () => {
    const photo = dropping;
    setDropping(null);
    if (photo) await run('photo', () => api.removePhoto(token, place.id, photo.id));
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await api.remove(token, place.id);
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
      label={`Publish ${words.place}`}
      loading={busy === 'publish'}
      disabled={place.missing.length > 0}
      onPress={() => run('publish', () => withActionKey(`${module}-publish`, place.id, (idempotencyKey) => api.publish(token, place.id, { idempotencyKey })))}
    />
  ) : place.status === 'live' ? (
    <PrimaryButton label="Open the board" variant="outline" onPress={() => router.push({ pathname: '/(customer)/appointment-desk/[module]/[id]', params: { module, id: place.id } })} />
  ) : null;

  return (
    <ScreenContainer title={words.Place} footer={footer}>
      {fresh && draft ? <Notice tone="success" text={`Saved as a draft. Add photos, a ${words.staff} and a ${words.service}, then publish.`} /> : null}

      <View style={styles.head}>
        <View style={styles.rowText}>
          <Text style={styles.title}>{place.name}</Text>
          <Text style={styles.small}>{[place.venue.address, place.venue.city].join(', ')}</Text>
          <Text style={styles.small}>{[place.audience ? AUDIENCE[place.audience] : null, place.registration ? `Reg. ${place.registration}` : null, hoursText(place.hours)].filter(Boolean).join(' · ')}</Text>
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>

      {place.removal ? <Notice tone="error" text={`Ruxstar took this ${words.place} down: ${place.removal.reason} Appointments still to come were cancelled and refunded.`} /> : null}

      {draft && place.missing.length ? (
        <View style={styles.note}>
          <Ionicons name="list-outline" size={20} color={Brand.warning} />
          <View style={styles.missing}>
            <Text style={styles.noteStrong}>Before you can publish</Text>
            {place.missing.map((m) => (
              <Text key={m} style={styles.noteText}>{`• ${m}`}</Text>
            ))}
          </View>
        </View>
      ) : null}

      <Section title={`Photos (${place.photos.length} of ${MAX_PHOTOS})`} />
      <Photos place={place} busy={busy === 'photo'} onAdd={addPhoto} onRemove={setDropping} />
      <Text style={styles.small}>{`The first photo is the cover ${words.customer}s see in the list.`}</Text>

      {place.amenities.length ? (
        <>
          <Section title="What it has" />
          <Text style={styles.text}>{place.amenities.map((a) => AMENITY[a].label).join(' · ')}</Text>
        </>
      ) : null}

      <Text style={styles.small}>{place.changeHours ? `${words.Customer}s can change their time once, up to ${place.changeHours} hours before.` : 'Time changes aren’t allowed.'}</Text>

      <Section title={words.Staffs} />
      {place.staffList.length ? (
        <View style={styles.rows}>
          {place.staffList.map((p) => (
            <Row
              key={p.id}
              icon="person-outline"
              title={staffText(p)}
              subtitle={[hoursText(p.hours), (p.seats ?? 1) > 1 ? `${p.seats} ${words.customer}s at the same time` : null].filter(Boolean).join('\n')}
              badge={p.status === 'paused' ? 'Paused' : undefined}
              onPress={open ? () => editStaff(p.id) : undefined}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.small}>{`Each ${words.staff} has their own working hours. Add at least one.`}</Text>
      )}
      {open ? <TextLink label={`Add a ${words.staff}`} onPress={() => editStaff()} /> : null}

      <Section title={words.Services} />
      {place.serviceList.length ? (
        <View style={styles.rows}>
          {place.serviceList.map((s) => (
            <Row
              key={s.id}
              icon="pricetag-outline"
              title={s.name}
              subtitle={`${durationText(s.minutes)} · ${money(s.price)} · ${doneByText(s, place.staffList, words)}`}
              badge={s.status === 'paused' ? 'Paused' : undefined}
              onPress={open ? () => editService(s.id) : undefined}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.small}>{`A ${words.service} has a length, a price and who does it. Add at least one.`}</Text>
      )}
      {open ? <TextLink label={`Add a ${words.service}`} onPress={() => editService()} /> : null}

      <Section title="More" />
      <View style={styles.rows}>
        {open ? (
          <Row
            icon="create-outline"
            title="Edit details"
            subtitle="Name, address, hours, what it has and refunds"
            onPress={() => router.push({ pathname: '/(vendor)/places/[module]/[id]/edit', params: { module, id: place.id } })}
          />
        ) : null}
        {draft ? null : (
          <Row
            icon="receipt-outline"
            title="Appointments"
            subtitle={`${place.upcoming} still to come`}
            onPress={() => router.push({ pathname: '/(customer)/appointment-desk/[module]/[id]/bookings', params: { module, id: place.id } })}
          />
        )}
        <Row
          icon="person-add-outline"
          title="Front desk team"
          subtitle="Invite people to run the board, mark arrivals and block time"
          onPress={() => router.push({ pathname: '/(vendor)/businesses/[id]/team', params: { id: place.business.id } })}
        />
      </View>

      {failure ? <ErrorBanner message={failure} /> : null}

      {draft ? <TextLink muted label="Delete this draft" onPress={() => setDeleting(true)} /> : null}

      <ConfirmSheet
        visible={deleting}
        title="Delete this draft?"
        message={`${place.name}, its ${words.staffs} and ${words.services} will be deleted. This can’t be undone.`}
        confirmLabel="Delete"
        loading={busy === 'delete'}
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
      <ConfirmSheet
        visible={!!dropping}
        title="Remove this photo?"
        message={`${words.Customer}s won’t see it any more.`}
        confirmLabel="Remove"
        onConfirm={dropPhoto}
        onCancel={() => setDropping(null)}
      />
    </ScreenContainer>
  );
}

/** An owner's salon or clinic: photos, publishing, its stylists or doctors and services, and links to its board, appointments and team. */
export function ManagePlaceScreen({ module }: { module: ApptModule }) {
  const token = useAuthToken();
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { data, loading, error, reload, setData } = useAsyncResource(() => vendorAppointmentsOf(module).get(token, id), `${module}|${id}`);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  return data ? (
    <Dashboard module={module} place={data} setPlace={setData} reload={reload} fresh={fresh === '1'} />
  ) : (
    <ScreenContainer title={WORDS[module].Place}>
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
  note: { flexDirection: 'row', gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.md, backgroundColor: Brand.surfaceAlt },
  noteText: { ...Typography.caption, fontSize: 14, color: Brand.text, flex: 1 },
  noteStrong: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text },
  missing: { flex: 1, gap: 2 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  thumb: { width: '31%', aspectRatio: 16 / 9, borderRadius: Radius.md, overflow: 'hidden' },
  thumbImage: { width: '100%', height: '100%' },
  cover: {
    position: 'absolute',
    left: 4,
    bottom: 4,
    paddingHorizontal: 6,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    backgroundColor: 'rgba(13,12,18,0.78)',
    ...Typography.caption,
    fontSize: 11,
    color: Brand.text,
  },
  remove: { position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(13,12,18,0.78)' },
  add: { alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderStyle: 'dashed', borderColor: Brand.border, backgroundColor: Brand.surface },
  rows: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  rowIcon: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(180,92,242,0.14)' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
});
