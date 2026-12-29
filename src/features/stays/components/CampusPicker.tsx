import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { InputField } from '@/components/ui/InputField';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Section } from '@/features/coaching/components/Parts';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import { StaysService } from '@/services/stays-service';
import type { InstitutionCard } from '@/types/institution';
import { setCampus, useCampus } from '../lib/campus';
import { distanceText } from '../lib/stays';

const DELAY_MS = 350;
const SHOWN = 6;

/** Picks the college distances are measured from. Changing it changes every distance on the screen. */
export function CampusPicker() {
  const token = useAuthToken();
  const campus = useCampus();
  const [text, setText] = useState('');
  const [found, setFound] = useState<{ q: string; items: InstitutionCard[] | null } | null>(null);
  const q = text.trim();

  useEffect(() => {
    if (q.length < 2) return;
    let gone = false;
    const t = setTimeout(() => {
      InstitutionService.list(token, { q }).then(
        (page) => !gone && setFound({ q, items: page.items.slice(0, SHOWN) }),
        () => !gone && setFound({ q, items: null }),
      );
    }, DELAY_MS);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [q, token]);

  if (campus) {
    return (
      <View style={styles.box}>
        <View style={styles.row}>
          <Ionicons name="location-outline" size={18} color={Brand.primarySoft} />
          <Text style={styles.name}>{`Distance from ${campus.name}`}</Text>
        </View>
        <TextLink
          label="Change college"
          onPress={() => {
            setText('');
            setCampus(null);
          }}
        />
        <Text style={styles.small}>In a straight line. Map data © OpenStreetMap</Text>
      </View>
    );
  }
  const now = q.length >= 2 && found?.q === q ? found : null;
  return (
    <View style={styles.box}>
      <InputField value={text} onChangeText={setText} placeholder="Your college, to see how far places are" accessibilityLabel="Your college" autoCorrect={false} maxLength={120} />
      {now?.items === null ? <Text style={styles.small}>Couldn’t search colleges. Try again.</Text> : null}
      {now?.items?.length === 0 ? <Text style={styles.small}>No college on Ruxstar starts with that.</Text> : null}
      {now?.items?.map((i) => (
        <Pressable
          key={i.id}
          accessibilityRole="button"
          accessibilityLabel={`${i.name}, ${i.city}`}
          onPress={() => {
            Feedback.select();
            setCampus({ id: i.id, name: i.name });
          }}
          style={({ pressed }) => [styles.option, pressed && styles.pressed]}
        >
          <Text style={styles.name}>{i.name}</Text>
          <Text style={styles.small}>{i.city}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** How far one property is from the college picked, worked out again when it changes. */
export function CampusDistance({ propertyId }: { propertyId: string }) {
  const token = useAuthToken();
  const campus = useCampus();
  const key = `${propertyId}|${campus?.id ?? ''}`;
  const got = useAsyncResource(
    () => (campus ? StaysService.get(token, propertyId, campus.id).then((p) => ({ key, km: p.distanceKm ?? null })) : Promise.resolve({ key, km: null })),
    key,
  );
  const line = !campus ? null : got.data?.key === key ? distanceText(got.data.km, campus.name) : got.error ? 'Distance unavailable' : 'Checking the distance…';
  return (
    <>
      <Section title="Distance from your college" />
      {line ? <Text style={styles.name}>{line}</Text> : null}
      <CampusPicker />
    </>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.one },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text, flexShrink: 1 },
  small: { ...Typography.caption, color: Brand.textMuted },
  option: { minHeight: 48, justifyContent: 'center', paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Radius.md, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  pressed: { opacity: 0.8 },
});
