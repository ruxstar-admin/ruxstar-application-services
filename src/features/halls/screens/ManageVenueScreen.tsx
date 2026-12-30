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
import { toUploadJpeg } from '@/features/profile/lib/profile-photo';
import { money } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { VendorHallsService } from '@/services/hall-service';
import type { HallPhoto, VendorVenue } from '@/types/halls';
import { MAX_PHOTOS, PHOTO_ASPECT, PHOTO_SIDE, VenuePhotos } from '../components/VenuePhotos';
import { AMENITY, SESSION_NAME, VENUE_STATUS, capacityText, packageText } from '../lib/halls';

type Icon = keyof typeof Ionicons.glyphMap;

/** Without `onPress`, as on a venue Ruxstar took down, it only shows. */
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

function Dashboard({ venue, setVenue, reload, fresh }: { venue: VendorVenue; setVenue: (v: VendorVenue) => void; reload: () => void; fresh: boolean }) {
  const router = useRouter();
  const token = useAuthToken();
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [dropping, setDropping] = useState<HallPhoto | null>(null);
  const status = VENUE_STATUS[venue.status];
  const draft = venue.status === 'draft';
  const open = venue.status !== 'removed';
  const edit = (pathname: '/(vendor)/venues/[id]/hall' | '/(vendor)/venues/[id]/package' | '/(vendor)/venues/[id]/add-on', key: string, itemId?: string) =>
    router.push({ pathname, params: { id: venue.id, ...(itemId ? { [key]: itemId } : {}) } });

  const run = async (name: string, action: () => Promise<VendorVenue>) => {
    setBusy(name);
    setFailure(null);
    try {
      setVenue(await action());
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
    void run('photo', async () => VendorHallsService.addPhoto(token, venue.id, await toUploadJpeg(asset, PHOTO_SIDE, PHOTO_ASPECT)));
  };

  const dropPhoto = async () => {
    const photo = dropping;
    setDropping(null);
    if (photo) await run('photo', () => VendorHallsService.removePhoto(token, venue.id, photo.id));
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await VendorHallsService.remove(token, venue.id);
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
      label="Publish venue"
      loading={busy === 'publish'}
      disabled={venue.missing.length > 0}
      onPress={() => run('publish', () => withActionKey('hall-venue-publish', venue.id, (idempotencyKey) => VendorHallsService.publish(token, venue.id, { idempotencyKey })))}
    />
  ) : venue.status === 'live' ? (
    <PrimaryButton label="Open the calendar" variant="outline" onPress={() => router.push({ pathname: '/(customer)/hall-desk/[id]', params: { id: venue.id } })} />
  ) : null;

  return (
    <ScreenContainer title="Venue" footer={footer}>
      {fresh && draft ? <Notice tone="success" text="Saved as a draft. Add photos and a hall with its sessions, then publish." /> : null}

      <View style={styles.head}>
        <View style={styles.rowText}>
          <Text style={styles.title}>{venue.name}</Text>
          <Text style={styles.small}>{[venue.venue.address, venue.venue.city].join(', ')}</Text>
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>

      {venue.removal ? <Notice tone="error" text={`Ruxstar took this venue down: ${venue.removal.reason} Bookings still to come were cancelled and refunded.`} /> : null}

      {draft && venue.missing.length ? (
        <View style={styles.note}>
          <Ionicons name="list-outline" size={20} color={Brand.warning} />
          <View style={styles.missing}>
            <Text style={styles.noteStrong}>Before you can publish</Text>
            {venue.missing.map((m) => (
              <Text key={m} style={styles.noteText}>{`• ${m}`}</Text>
            ))}
          </View>
        </View>
      ) : null}

      <Section title={`Photos (${venue.photos.length} of ${MAX_PHOTOS})`} />
      <VenuePhotos photos={venue.photos} name={venue.name} editable={open} busy={busy === 'photo'} onAdd={addPhoto} onRemove={setDropping} />
      <Text style={styles.small}>The first photo is the cover customers see in the list.</Text>

      {venue.amenities.length ? (
        <>
          <Section title="What it has" />
          <Text style={styles.text}>{venue.amenities.map((a) => AMENITY[a].label).join(' · ')}</Text>
        </>
      ) : null}

      <Section title="Payment and refunds" />
      <Text style={styles.text}>{venue.terms.text}</Text>
      <Text style={styles.small}>{venue.refundRule}</Text>

      <Section title="Halls" />
      {venue.hallList.length ? (
        <View style={styles.rows}>
          {venue.hallList.map((h) => (
            <Row
              key={h.id}
              icon="easel-outline"
              title={h.name}
              subtitle={`${capacityText(h)} · ${h.sessions.map((s) => `${SESSION_NAME[s.session]} ${money(s.price)}`).join(', ') || 'No sessions'}`}
              badge={h.status === 'paused' ? 'Paused' : undefined}
              onPress={open ? () => edit('/(vendor)/venues/[id]/hall', 'hallId', h.id) : undefined}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.small}>Each hall has its capacity and the sessions you rent it for: morning, evening or the full day. Add at least one.</Text>
      )}
      {open ? <TextLink label="Add a hall" onPress={() => edit('/(vendor)/venues/[id]/hall', 'hallId')} /> : null}

      <Section title="Packages" />
      {venue.packages.length ? (
        <View style={styles.rows}>
          {venue.packages.map((p) => (
            <Row
              key={p.id}
              icon={p.kind === 'catering' ? 'restaurant-outline' : 'home-outline'}
              title={p.name}
              subtitle={[packageText(p), p.services.length ? `${p.services.length} service${p.services.length === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')}
              badge={p.status === 'paused' ? 'Paused' : undefined}
              onPress={open ? () => edit('/(vendor)/venues/[id]/package', 'packageId', p.id) : undefined}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.small}>Optional. Without packages, customers book the hall alone. Add catering priced by the plate.</Text>
      )}
      {open ? <TextLink label="Add a package" onPress={() => edit('/(vendor)/venues/[id]/package', 'packageId')} /> : null}

      <Section title="Add-ons" />
      {venue.addOns.length ? (
        <View style={styles.rows}>
          {venue.addOns.map((a) => (
            <Row
              key={a.id}
              icon="sparkles-outline"
              title={a.name}
              subtitle={`${money(a.price)} a booking${a.description ? ` · ${a.description}` : ''}`}
              badge={a.status === 'paused' ? 'Paused' : undefined}
              onPress={open ? () => edit('/(vendor)/venues/[id]/add-on', 'addOnId', a.id) : undefined}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.small}>Optional extras like decoration, a DJ or photography, each at one price per booking.</Text>
      )}
      {open ? <TextLink label="Add an add-on" onPress={() => edit('/(vendor)/venues/[id]/add-on', 'addOnId')} /> : null}

      <Section title="More" />
      <View style={styles.rows}>
        {open ? (
          <Row
            icon="create-outline"
            title="Edit details"
            subtitle="Name, address, what it has, advance, balance and refunds"
            onPress={() => router.push({ pathname: '/(vendor)/venues/[id]/edit', params: { id: venue.id } })}
          />
        ) : null}
        {draft ? null : (
          <Row
            icon="receipt-outline"
            title="Bookings"
            subtitle={`${venue.upcoming} still to come`}
            onPress={() => router.push({ pathname: '/(customer)/hall-desk/[id]/bookings', params: { id: venue.id } })}
          />
        )}
        {draft ? null : (
          <Row
            icon="walk-outline"
            title="Site visits"
            subtitle="Customers asking to see the venue"
            onPress={() => router.push({ pathname: '/(customer)/hall-desk/[id]/visits', params: { id: venue.id } })}
          />
        )}
        <Row
          icon="person-add-outline"
          title="Venue team"
          subtitle="Invite people to see the calendar, block dates and answer site visits"
          onPress={() => router.push({ pathname: '/(vendor)/businesses/[id]/team', params: { id: venue.business.id } })}
        />
      </View>

      {failure ? <ErrorBanner message={failure} /> : null}

      {draft ? <TextLink muted label="Delete this draft" onPress={() => setDeleting(true)} /> : null}

      <ConfirmSheet
        visible={deleting}
        title="Delete this draft?"
        message={`${venue.name}, its halls, packages and add-ons will be deleted. This can’t be undone.`}
        confirmLabel="Delete"
        loading={busy === 'delete'}
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
      <ConfirmSheet visible={!!dropping} title="Remove this photo?" message="Customers won’t see it any more." confirmLabel="Remove" onConfirm={dropPhoto} onCancel={() => setDropping(null)} />
    </ScreenContainer>
  );
}

/** An owner's venue: photos, publishing, its halls, packages and add-ons, and links to its calendar, bookings, visits and team. */
export function ManageVenueScreen() {
  const token = useAuthToken();
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { data, loading, error, reload, setData } = useAsyncResource(() => VendorHallsService.get(token, id), `venue|${id}`);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  return data ? (
    <Dashboard venue={data} setVenue={setData} reload={reload} fresh={fresh === '1'} />
  ) : (
    <ScreenContainer title="Venue">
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
  rows: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  rowIcon: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(180,92,242,0.14)' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
});
