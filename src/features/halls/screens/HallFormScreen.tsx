import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { toUploadJpeg } from '@/features/profile/lib/profile-photo';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { VendorHallsService } from '@/services/hall-service';
import type { HallPhoto, HallSession, VendorVenue } from '@/types/halls';
import { MAX_PHOTOS, PHOTO_ASPECT, PHOTO_SIDE, VenuePhotos } from '../components/VenuePhotos';
import { SESSIONS, SESSION_NAME } from '../lib/halls';
import { END_CLOCKS, START_CLOCKS, emptyHall, hallDraftOf, hallErrors, toHallInput, type HallDraft, type SessionDraft } from '../lib/forms';

const SESSION_HINT: Record<HallSession, string> = {
  morning: 'The first half of the day, like a wedding muhurtham or a lunch.',
  evening: 'The second half of the day, like a reception or a party.',
  full_day: 'Both halves together; nobody else can book the hall that day.',
};

function SessionFields({ session, value, error, onChange }: { session: HallSession; value: SessionDraft; error?: string; onChange: (v: SessionDraft) => void }) {
  const set = <K extends keyof SessionDraft>(key: K, v: SessionDraft[K]) => onChange({ ...value, [key]: v });
  return (
    <View style={styles.session}>
      <ToggleRow title={SESSION_NAME[session]} subtitle={SESSION_HINT[session]} value={value.on} onValueChange={(v) => set('on', v)} />
      {value.on ? (
        <>
          <View style={styles.pair}>
            <View style={styles.half}>
              <KeyedSelectField label="Starts" value={value.start} options={START_CLOCKS} onChange={(v) => set('start', v)} />
            </View>
            <View style={styles.half}>
              <KeyedSelectField label="Ends" value={value.end} options={END_CLOCKS} onChange={(v) => set('end', v)} />
            </View>
          </View>
          <View style={styles.pair}>
            <View style={styles.half}>
              <InputField label="Price (₹)" value={value.price} onChangeText={(v) => set('price', v)} keyboardType="decimal-pad" maxLength={9} />
            </View>
            <View style={styles.half}>
              <InputField label="Weekend price (₹)" value={value.weekendPrice} onChangeText={(v) => set('weekendPrice', v)} keyboardType="decimal-pad" maxLength={9} hint="Optional" />
            </View>
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </>
      ) : null}
    </View>
  );
}

function Form({ venue, hallId, setVenue }: { venue: VendorVenue; hallId?: string; setVenue: (v: VendorVenue) => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const hall = hallId ? venue.hallList.find((h) => h.id === hallId) : undefined;
  const [draft, setDraft] = useState<HallDraft>(() => (hall ? hallDraftOf(hall) : emptyHall()));
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState<'save' | 'delete' | 'photo' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [dropping, setDropping] = useState<HallPhoto | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef(newIdempotencyKey());
  const errors = hallErrors(draft);
  const err = (field: keyof typeof errors) => (shown ? errors[field] : undefined);
  const set = <K extends keyof HallDraft>(key: K, value: HallDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setSession = (s: HallSession, v: SessionDraft) => setDraft((d) => ({ ...d, sessions: { ...d.sessions, [s]: v } }));

  const save = async () => {
    setShown(true);
    if (Object.keys(errors).length) {
      Feedback.error();
      return;
    }
    setBusy('save');
    setFailure(null);
    try {
      const body = toHallInput(draft);
      if (hall) await VendorHallsService.updateHall(token, hall.id, body);
      else await VendorHallsService.addHall(token, venue.id, body, { idempotencyKey: attempt.current });
      Feedback.success();
      router.back();
    } catch (e) {
      Feedback.error();
      setFailure(errorText(e));
      if (!keepIdempotencyKey(e)) attempt.current = newIdempotencyKey();
    } finally {
      setBusy(null);
    }
  };

  const photo = async (action: () => Promise<VendorVenue>) => {
    setBusy('photo');
    setFailure(null);
    try {
      setVenue(await action());
      Feedback.success();
    } catch (e) {
      Feedback.error();
      setFailure(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const addPhoto = async () => {
    if (!hall) return;
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 1 });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    void photo(async () => VendorHallsService.addHallPhoto(token, hall.id, await toUploadJpeg(asset, PHOTO_SIDE, PHOTO_ASPECT)));
  };

  const dropPhoto = async () => {
    const p = dropping;
    setDropping(null);
    if (hall && p) await photo(() => VendorHallsService.removeHallPhoto(token, hall.id, p.id));
  };

  const remove = async () => {
    if (!hall) return;
    setBusy('delete');
    try {
      await VendorHallsService.removeHall(token, hall.id);
      Feedback.success();
      setDeleting(false);
      router.back();
    } catch (e) {
      Feedback.error();
      setDeleting(false);
      setFailure(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const footer = <PrimaryButton label={hall ? 'Save hall' : 'Add hall'} loading={busy === 'save'} onPress={save} />;

  return (
    <ScreenContainer title={hall ? 'Edit hall' : 'New hall'} footer={footer}>
      <InputField label="Hall name" value={draft.name} onChangeText={(v) => set('name', v)} maxLength={80} placeholder="Like “Grand Ballroom” or “Lawn”" error={err('name')} />
      <InputField
        label="About the hall (optional)"
        value={draft.description}
        onChangeText={(v) => set('description', v)}
        multiline
        maxLength={1000}
        showCount
        placeholder="Floor, stage, decor, what it suits best"
      />
      <View style={styles.pair}>
        <View style={styles.half}>
          <InputField label="Seated guests" value={draft.seated} onChangeText={(v) => set('seated', v)} keyboardType="number-pad" maxLength={6} error={err('seated')} />
        </View>
        <View style={styles.half}>
          <InputField label="Floating guests" value={draft.floating} onChangeText={(v) => set('floating', v)} keyboardType="number-pad" maxLength={6} error={err('floating')} />
        </View>
      </View>
      <Text style={styles.hint}>Floating is guests standing and moving about; a booking can bring up to that many.</Text>

      <Section title="Sessions" />
      <Text style={styles.hint}>Customers book a date and one of these. Weekend prices apply on Saturdays and Sundays.</Text>
      {SESSIONS.map((s) => (
        <SessionFields key={s} session={s} value={draft.sessions[s]} error={err(s)} onChange={(v) => setSession(s, v)} />
      ))}
      {err('sessions') ? <ErrorBanner message={err('sessions')!} /> : null}

      {hall ? (
        <>
          <Section title={`Photos (${hall.photos.length} of ${MAX_PHOTOS})`} />
          <VenuePhotos photos={hall.photos} name={hall.name} editable cover={false} busy={busy === 'photo'} onAdd={addPhoto} onRemove={setDropping} />
        </>
      ) : (
        <Text style={styles.hint}>You can add photos of the hall once it’s saved.</Text>
      )}

      <ToggleRow
        title="Pause bookings"
        subtitle="Customers still see it but can’t book it. Bookings already made stay."
        icon="pause-circle-outline"
        value={draft.paused}
        onValueChange={(v) => set('paused', v)}
      />

      {failure ? <ErrorBanner message={failure} /> : null}
      {hall ? <TextLink muted label="Delete this hall" onPress={() => setDeleting(true)} /> : null}

      <ConfirmSheet
        visible={deleting}
        title="Delete this hall?"
        message={`${draft.name || 'This hall'} will be taken off the venue. A hall with bookings still to come can’t be deleted; pause it instead.`}
        confirmLabel="Delete"
        loading={busy === 'delete'}
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
      <ConfirmSheet visible={!!dropping} title="Remove this photo?" message="Customers won’t see it any more." confirmLabel="Remove" onConfirm={dropPhoto} onCancel={() => setDropping(null)} />
    </ScreenContainer>
  );
}

/** Adding a hall to a venue, or changing `hallId`: capacity, the sessions with their times and prices, and photos. */
export function HallFormScreen() {
  const token = useAuthToken();
  const { id, hallId } = useLocalSearchParams<{ id: string; hallId?: string }>();
  const venue = useAsyncResource(() => VendorHallsService.get(token, id), `venue|${id}`);
  return venue.data ? (
    <Form venue={venue.data} hallId={hallId} setVenue={venue.setData} />
  ) : (
    <ScreenContainer title={hallId ? 'Edit hall' : 'New hall'}>
      <AsyncBoundary loading={venue.loading} error={venue.error} hasData={false} onRetry={venue.reload} skeletonRows={5}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hint: { ...Typography.caption, color: Brand.textMuted },
  error: { ...Typography.caption, color: Brand.error },
  pair: { flexDirection: 'row', gap: Spacing.two },
  half: { flex: 1 },
  session: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
});
