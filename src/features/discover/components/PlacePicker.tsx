import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { locateMe } from '@/features/gym/lib/locate';
import { useAuthToken } from '@/hooks/use-auth-token';
import { errorText } from '@/features/events/lib/messages';
import { Feedback } from '@/lib/haptics';
import { ProfileService } from '@/services/profile-service';
import { usePlaceStore, type Place } from '@/stores/place-store';
import { readPlace } from '../lib/place';

/** Which city Discover shows: by name, by PIN code, or from the phone's location when they choose to share it. */
export function PlacePicker() {
  const token = useAuthToken();
  const { place, setPlace } = usePlaceStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'typed' | 'here' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const close = () => {
    setOpen(false);
    setText('');
    setProblem(null);
  };
  const pick = (next: Place | null) => {
    Feedback.select();
    setPlace(next);
    close();
  };

  const save = async () => {
    const typed = readPlace(text);
    if (!typed) return setProblem('Type a city name or a 6-digit PIN code.');
    if ('city' in typed) return pick({ city: typed.city, pincode: null });
    setBusy('typed');
    setProblem(null);
    try {
      const { city } = await ProfileService.cityOfPin(token, typed.pincode);
      if (city) pick({ city, pincode: typed.pincode });
      else setProblem('We couldn’t find that PIN code. Type the city’s name instead.');
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const locate = async () => {
    setBusy('here');
    setProblem(null);
    try {
      const found = await locateMe();
      if (!('point' in found)) return setProblem('Couldn’t get your location. Type your city or PIN code instead.');
      const { city } = await ProfileService.cityAt(token, found.point.lat, found.point.lng);
      if (city) pick({ city, pincode: null });
      else setProblem('We couldn’t tell which city that is. Type it instead.');
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const shown = place ? [place.city, place.pincode].filter(Boolean).join(' · ') : 'All cities';
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Showing ${shown}. Change city or PIN code`}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={() => {
          Feedback.tap();
          setOpen(true);
        }}
      >
        <Ionicons name="location-outline" size={18} color={Brand.primarySoft} />
        <Text style={styles.city} numberOfLines={1}>
          {shown}
        </Text>
        <Text style={styles.change}>{place ? 'Change' : 'Choose city or PIN'}</Text>
      </Pressable>
      <BottomSheet visible={open} onClose={close} title="Where are you looking?">
        <InputField
          value={text}
          onChangeText={setText}
          placeholder="City or PIN code"
          accessibilityLabel="City or PIN code"
          autoCorrect={false}
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={() => void save()}
          error={problem ?? undefined}
        />
        <PrimaryButton label="Show" onPress={() => void save()} loading={busy === 'typed'} disabled={!!busy} />
        <PrimaryButton label="Use my location" variant="outline" onPress={() => void locate()} loading={busy === 'here'} disabled={!!busy} />
        {place ? <PrimaryButton label="All cities" variant="outline" onPress={() => pick(null)} disabled={!!busy} /> : null}
        <View>
          <Text style={styles.note}>Your address is checked again when you order. Map data © OpenStreetMap contributors.</Text>
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.two,
    maxWidth: '100%',
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.surface,
  },
  pressed: { opacity: 0.7 },
  city: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text, flexShrink: 1 },
  change: { ...Typography.caption, color: Brand.textMuted },
  note: { ...Typography.caption, color: Brand.textMuted },
});
