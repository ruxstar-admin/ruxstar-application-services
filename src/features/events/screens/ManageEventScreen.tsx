import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { ShopCover } from '@/features/pod/components/ShopCover';
import { toUploadJpeg } from '@/features/profile/lib/profile-photo';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { organiserEvents } from '@/services/events-service';
import type { VendorEvent } from '@/types/events';
import { EventSales } from '../components/EventSales';
import { EVENT_STATUS, KIND_LABEL, whenLine } from '../lib/events';
import { BUSINESS, organiserCopy, organiserPaths, type Organiser } from '../lib/organiser';
import { errorText } from '../lib/messages';

/** Posters are 16:9 on the event card; the API keeps them within 1440 px. */
const POSTER_SIDE = 1440;
const POSTER_ASPECT = 16 / 9;

function Row({ icon, title, subtitle, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => {
        Feedback.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={22} color={Brand.primarySoft} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.small}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Brand.textFaint} />
    </Pressable>
  );
}

function Dashboard({
  event,
  organiser,
  setEvent,
  reload,
  fresh,
}: {
  event: VendorEvent;
  organiser: Organiser;
  setEvent: (e: VendorEvent) => void;
  reload: () => void;
  fresh: boolean;
}) {
  const router = useRouter();
  const token = useAuthToken();
  const api = organiserEvents(organiser);
  const paths = organiserPaths(organiser, event.id);
  const copy = organiserCopy(organiser);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const status = EVENT_STATUS[event.status];
  const draft = event.status === 'draft';
  const open = event.status === 'draft' || event.status === 'live';

  const run = async (name: string, action: () => Promise<VendorEvent>) => {
    setBusy(name);
    setFailure(null);
    try {
      setEvent(await action());
      Feedback.success();
      return true;
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
      reload();
      return false;
    } finally {
      setBusy(null);
    }
  };

  const poster = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 1 });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    void run('photo', async () => api.setPhoto(token, event.id, await toUploadJpeg(asset, POSTER_SIDE, POSTER_ASPECT)));
  };

  const cancel = async () => {
    const done = await run('cancel', () => withActionKey('event-cancel', { id: event.id, reason: reason.trim() }, (idempotencyKey) => api.cancel(token, event.id, reason.trim(), { idempotencyKey })));
    if (done) setCancelling(false);
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await api.remove(token, event.id);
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
      label="Publish and start selling"
      loading={busy === 'publish'}
      disabled={event.missing.length > 0}
      onPress={() => run('publish', () => withActionKey('event-publish', event.id, (idempotencyKey) => api.publish(token, event.id, { idempotencyKey })))}
    />
  ) : event.status === 'live' && !event.online ? (
    <PrimaryButton label="Scan tickets" onPress={() => router.push({ pathname: '/(customer)/gate/[id]', params: { id: event.id } })} />
  ) : null;

  return (
    <ScreenContainer title="Event" footer={footer}>
      {fresh && draft ? (
        <View style={styles.note}>
          <Ionicons name="checkmark-circle" size={20} color={Brand.success} />
          <Text style={styles.noteText}>Saved as a draft. Add a poster, then publish it to start selling.</Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={event.photo ? 'Change the poster' : 'Add a poster'}
        disabled={!open || busy === 'photo'}
        onPress={poster}
        style={({ pressed }) => [styles.poster, pressed && styles.pressed]}
      >
        <ShopCover photo={event.photo ? { ...event.photo, smaller: [] } : null} name={event.title} width={400} style={styles.posterImage}>
          {open ? (
            <View style={styles.posterButton}>
              {busy === 'photo' ? <ActivityIndicator color={Brand.text} size="small" /> : <Ionicons name="image-outline" size={16} color={Brand.text} />}
              <Text style={styles.posterText}>{event.photo ? 'Change poster' : 'Add a poster'}</Text>
            </View>
          ) : null}
        </ShopCover>
      </Pressable>

      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title}>{event.title}</Text>
          <Text style={styles.small}>{`${KIND_LABEL[event.kind]} · ${whenLine(event.startsAt, event.endsAt)}`}</Text>
          <Text style={styles.small}>{event.online ? 'Online' : [event.venue?.name, event.venue?.city].filter(Boolean).join(', ')}</Text>
          {organiser.kind === 'community' ? (
            <Text style={styles.small}>{event.visibility === 'members' ? 'Only its members see it and book' : 'Everyone can see it and book'}</Text>
          ) : null}
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>

      {event.cancellation ? (
        <View style={styles.note}>
          <Ionicons name="close-circle-outline" size={20} color={Brand.error} />
          <Text style={styles.noteText}>
            {`${event.cancellation.by === 'staff' ? 'Ruxstar took this event down' : copy.cancelled}: ${event.cancellation.reason} Everyone who booked is refunded in full.`}
          </Text>
        </View>
      ) : null}

      {draft && event.missing.length ? (
        <View style={styles.note}>
          <Ionicons name="list-outline" size={20} color={Brand.warning} />
          <View style={styles.missing}>
            <Text style={styles.noteStrong}>Before you can publish</Text>
            {event.missing.map((m) => (
              <Text key={m} style={styles.noteText}>{`• ${m}`}</Text>
            ))}
          </View>
        </View>
      ) : null}

      <EventSales event={event} shareLabel={copy.share} />

      <View style={styles.rows}>
        {draft ? null : (
          <Row icon="people-outline" title={copy.bookings} subtitle="Who booked, their answers, and who came in" onPress={() => router.push(paths.bookings)} />
        )}
        {open ? <Row icon="create-outline" title="Edit details" subtitle="Name, time, venue, ticket types and questions" onPress={() => router.push(paths.edit)} /> : null}
        {event.status === 'live' ? (
          <Row
            icon="people-circle-outline"
            title="Staff"
            subtitle="Add people for this event and tick what they can do"
            onPress={() => router.push({ pathname: '/(customer)/gate/staff/[id]', params: { id: event.id } })}
          />
        ) : null}
        {event.status === 'live' && !event.online ? (
          <Row
            icon="pulse-outline"
            title="Live gates"
            subtitle="Who came in, who left and how many are inside now"
            onPress={() => router.push({ pathname: '/(customer)/gate/live/[id]', params: { id: event.id } })}
          />
        ) : null}
        {draft ? null : (
          <Row
            icon="cash-outline"
            title="Sales and refunds"
            subtitle="Money collected, and refunding a booking"
            onPress={() => router.push({ pathname: '/(customer)/gate/sales/[id]', params: { id: event.id } })}
          />
        )}
        {event.status === 'live' && !event.online && event.business ? (
          <Row
            icon="shield-checkmark-outline"
            title="Gate keepers"
            subtitle="Invite people who only scan tickets"
            onPress={() => router.push({ pathname: '/(vendor)/businesses/[id]/team', params: { id: event.business!.id } })}
          />
        ) : null}
        {organiser.kind === 'community' && !draft ? (
          <Row icon="eye-outline" title="See it as people do" subtitle="The event page, where they book" onPress={() => router.push({ pathname: '/(customer)/events/[id]', params: { id: event.id } })} />
        ) : null}
      </View>
      {organiser.kind === 'community' && event.status === 'live' && !event.online ? (
        <Text style={styles.small}>Its admins and the people who can post scan tickets at the gate.</Text>
      ) : null}

      {failure ? <ErrorBanner message={failure} /> : null}

      {event.status === 'live' ? <TextLink muted label="Cancel this event" onPress={() => setCancelling(true)} /> : null}
      {draft ? <TextLink muted label="Delete this draft" onPress={() => setDeleting(true)} /> : null}

      <BottomSheet visible={cancelling} onClose={() => setCancelling(false)} title="Cancel this event?">
        <Text style={styles.sheetText}>
          {event.counts.tickets
            ? `All ${event.counts.tickets} tickets are cancelled and everyone gets a full refund, platform fee included. This can’t be undone.`
            : 'It comes off sale for good. This can’t be undone.'}
        </Text>
        <InputField label="Tell people why" value={reason} onChangeText={setReason} maxLength={300} placeholder="e.g. Heavy rain is forecast" multiline />
        <PrimaryButton label="Cancel the event" loading={busy === 'cancel'} disabled={reason.trim().length < 5} onPress={cancel} />
        <PrimaryButton label="Keep it" variant="outline" onPress={() => setCancelling(false)} disabled={busy === 'cancel'} />
      </BottomSheet>

      <ConfirmSheet
        visible={deleting}
        title="Delete this draft?"
        message={`${event.title} will be deleted. This can’t be undone.`}
        confirmLabel="Delete"
        loading={busy === 'delete'}
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </ScreenContainer>
  );
}

/**
 * An organiser's event: poster, publishing, sales by ticket type, check-ins, and cancelling. A business's by default, with
 * the event as `id`; a community's when `organiser` says so, with `eventId`.
 */
export function ManageEventScreen({ organiser = BUSINESS, eventId }: { organiser?: Organiser; eventId?: string } = {}) {
  const token = useAuthToken();
  const params = useLocalSearchParams<{ id: string; fresh?: string }>();
  const id = eventId ?? params.id;
  const { data, loading, error, reload, setData } = useAsyncResource(() => organiserEvents(organiser).get(token, id), id);
  useRefetchOnFocus(useCallback(() => reload(), [reload]));
  return data ? (
    <Dashboard event={data} organiser={organiser} setEvent={setData} reload={reload} fresh={params.fresh === '1'} />
  ) : (
    <ScreenContainer title="Event">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={5}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  poster: { borderRadius: Radius.lg, overflow: 'hidden' },
  posterImage: { width: '100%', aspectRatio: 16 / 9 },
  posterButton: {
    position: 'absolute',
    right: Spacing.two,
    bottom: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(13,12,18,0.78)',
  },
  posterText: { ...Typography.caption, fontSize: 13, color: Brand.text },
  head: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  headText: { flex: 1, gap: 2 },
  title: { ...Typography.title, color: Brand.text },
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
  sheetText: { ...Typography.body, color: Brand.textMuted },
});
