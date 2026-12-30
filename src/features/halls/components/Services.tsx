import { StyleSheet, Text, View } from 'react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { InputField } from '@/components/ui/InputField';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Card, PickCard, Section } from '@/features/coaching/components/Parts';
import { money } from '@/features/vendor/lib/pod';
import type { OutsideRule, PackageView, RoyaltyBasis, ServicePick, ServiceView } from '@/types/halls';
import { addService, BASIS, OUTSIDE, outsideText, ROYALTY_NOTE, servicePreview, servicesLeft, serviceUsed, venueServiceText, type ServiceDraft } from '../lib/services';

const RULES = (Object.keys(OUTSIDE) as OutsideRule[]).map((key) => ({ key, label: OUTSIDE[key] }));
const OTHER = 'other';
const BASES: { key: RoyaltyBasis; label: string }[] = [
  { key: 'event', label: 'Per event' },
  { key: 'session', label: 'Per session' },
];

/** A package's services: may customers bring their own sound, DJ, decoration or anything else, and at what royalty. Same as the website. */
export function ServicesEditor({ list, onChange, error }: { list: ServiceDraft[]; onChange: (next: ServiceDraft[]) => void; error: (field: string) => string | undefined }) {
  const set = (key: string, patch: Partial<ServiceDraft>) => onChange(list.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const preview = servicePreview(list);
  return (
    <>
      <Section title="Outside services" />
      <Text style={styles.small}>
        Say what you offer yourself, and whether customers may bring someone from outside. Bookings already made keep what they were booked with.
      </Text>
      {list.map((d) => (
        <Card key={d.key}>
          {d.main ? (
            <Text style={styles.strong}>{d.name}</Text>
          ) : (
            <InputField label="Service" value={d.name} maxLength={80} onChangeText={(name) => set(d.key, { name })} error={error(`${d.key}.name`)} />
          )}
          <Text style={styles.small}>Outside provider</Text>
          <ChoiceChips<OutsideRule | ''> options={RULES} value={d.outside ?? ''} onChange={(v) => v && set(d.key, { outside: v })} secondary />
          {error(`${d.key}.outside`) ? <Text style={styles.error}>{error(`${d.key}.outside`)}</Text> : null}
          {d.outside === 'royalty' ? (
            <>
              <InputField
                label="Royalty (₹)"
                value={d.royalty}
                onChangeText={(royalty) => set(d.key, { royalty })}
                keyboardType="decimal-pad"
                maxLength={9}
                hint="Charged once per booking"
                error={error(`${d.key}.royalty`)}
              />
              <Text style={styles.small}>The royalty is</Text>
              <ChoiceChips options={BASES} value={d.basis} onChange={(basis) => set(d.key, { basis })} secondary />
            </>
          ) : null}
          <InputField
            label="Your own price (₹, optional)"
            value={d.price}
            onChangeText={(price) => set(d.key, { price })}
            keyboardType="decimal-pad"
            maxLength={9}
            hint="Leave empty if you don’t offer it"
            error={error(`${d.key}.price`)}
          />
          {!d.main || d.description || d.price ? (
            <InputField label="Description (optional)" value={d.description} onChangeText={(description) => set(d.key, { description })} multiline maxLength={300} placeholder="What’s included" />
          ) : null}
          {serviceUsed(d) ? <ToggleRow title="Show to customers" subtitle="Turned off, customers don’t see it." value={d.live} onValueChange={(live) => set(d.key, { live })} /> : null}
          {d.main ? null : <TextLink muted label="Remove this service" onPress={() => onChange(list.filter((x) => x.key !== d.key))} />}
        </Card>
      ))}
      <Text style={styles.strong}>Add service</Text>
      <ChoiceChips
        options={[...servicesLeft(list).map((name) => ({ key: name, label: name })), { key: OTHER, label: 'Other' }]}
        value=""
        onChange={(name) => onChange(addService(list, name === OTHER ? '' : name))}
        secondary
      />
      {preview.some((s) => s.status === 'live') ? (
        <Card>
          <Text style={styles.small}>What customers see</Text>
          <ServiceRules services={preview} />
        </Card>
      ) : null}
    </>
  );
}

/** A package's services and what bringing your own costs. */
export function ServiceRules({ services }: { services: readonly ServiceView[] }) {
  const live = services.filter((s) => s.status === 'live');
  if (!live.length) return null;
  return (
    <View style={styles.rules}>
      {live.map((s) => (
        <View key={s.id}>
          <Text style={styles.strong}>{s.name}</Text>
          {s.description ? <Text style={styles.small}>{s.description}</Text> : null}
          <Text style={styles.small}>{venueServiceText(s)}</Text>
          <Text style={styles.small}>{outsideText(s)}</Text>
        </View>
      ))}
    </View>
  );
}

/** Picking, for each service, the venue's own, your own, or neither. Never both. */
export function ServicePicker({ pkg, picks, onChange }: { pkg: PackageView; picks: readonly ServicePick[]; onChange: (next: ServicePick[]) => void }) {
  const live = pkg.services.filter((s) => s.status === 'live');
  if (!live.length) return null;
  const choose = (id: string, by: ServicePick['by'] | null) => onChange([...picks.filter((p) => p.id !== id), ...(by ? [{ id, by }] : [])]);
  return (
    <>
      <Section title="Services" />
      {live.map((s) => {
        const by = picks.find((p) => p.id === s.id)?.by ?? null;
        return (
          <View key={s.id} style={styles.picks}>
            <Text style={styles.strong}>{s.name}</Text>
            {s.description ? <Text style={styles.small}>{s.description}</Text> : null}
            <PickCard title="Don’t need it" lines={[]} picked={by === null} onPress={() => choose(s.id, null)} />
            {s.price !== null ? <PickCard title="The venue’s" lines={[]} right={money(s.price)} picked={by === 'venue'} onPress={() => choose(s.id, 'venue')} /> : null}
            <PickCard
              title="My own"
              lines={s.outside === 'royalty' ? [`Royalty ${BASIS[s.basis ?? 'event']}`] : []}
              right={s.outside === 'royalty' ? money(s.royalty ?? 0) : s.outside === 'free' ? 'Free' : undefined}
              picked={by === 'outside'}
              disabled={s.outside === 'not_allowed'}
              note={s.outside === 'not_allowed' ? `This venue doesn’t allow someone from outside for ${s.name}.` : null}
              onPress={() => choose(s.id, 'outside')}
            />
          </View>
        );
      })}
      {live.some((s) => s.outside === 'royalty') ? <Text style={styles.small}>{ROYALTY_NOTE}</Text> : null}
    </>
  );
}

const styles = StyleSheet.create({
  rules: { gap: Spacing.two },
  picks: { gap: Spacing.two },
  strong: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  error: { ...Typography.caption, color: Brand.error },
});
