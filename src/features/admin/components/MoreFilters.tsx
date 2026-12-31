import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Dropdown, FilterButton } from '@/components/ui/Dropdown';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { DayField } from '@/features/certificates/components/DayField';
import { reversed } from '@/features/vendor/lib/days';
import type { PeopleFilter } from '@/types/admin';
import { howMany, JOINED, MODULE_CHOICES, peopleFilter, ROLES, SEGMENTS, vendorFilter, type VendorFilter } from '../lib/more-filters';

const asParams = (filter: object) => Object.fromEntries(Object.entries(filter).map(([k, v]) => [k, v === true ? '1' : (v as string)]));

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.labelled}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>{children}</View>
    </View>
  );
}

/** One button and its sheet. Nothing changes until Show is pressed. Same filters as the website. */
export function MoreFilters(
  props: { list: 'people'; value: PeopleFilter; onChange: (value: PeopleFilter) => void } | { list: 'businesses'; value: VendorFilter; onChange: (value: VendorFilter) => void },
) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const on = howMany(props.value);
  const people = props.list === 'people';
  const put = (key: string) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));
  const wrong = reversed({ from: draft.from, to: draft.to });
  const done = (next: Record<string, string>) => {
    if (props.list === 'people') props.onChange(peopleFilter(next));
    else props.onChange(vendorFilter(next));
    setOpen(false);
  };

  return (
    <View style={styles.row}>
      <FilterButton
        label={on ? `More filters, ${on} on` : 'More filters'}
        active={on > 0}
        icon="options-outline"
        onPress={() => {
          setDraft(asParams(props.value));
          setOpen(true);
        }}
      />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title="More filters">
        <ScrollView contentContainerStyle={styles.fields} keyboardShouldPersistTaps="handled">
          {people ? (
            <>
              <ToggleRow title="Verified only" value={draft.verified === '1'} onValueChange={(v) => put('verified')(v ? '1' : '')} />
              <Labelled label="Kind">
                <Dropdown title="Kind" options={ROLES as readonly { key: string; label: string }[]} value={draft.role ?? ''} onChange={put('role')} />
              </Labelled>
              <Labelled label="Interested in">
                <Dropdown title="Interested in" options={[{ key: '', label: 'Anything' }, ...MODULE_CHOICES]} value={draft.interest ?? ''} onChange={put('interest')} />
              </Labelled>
            </>
          ) : (
            <Labelled label="Vendors">
              <Dropdown title="Vendors" options={SEGMENTS as readonly { key: string; label: string }[]} value={draft.segment ?? ''} onChange={put('segment')} />
            </Labelled>
          )}
          <InputField label="City" value={draft.city ?? ''} onChangeText={put('city')} maxLength={60} placeholder={people ? 'The city on their profile' : undefined} />
          {people ? (
            <>
              <InputField label="College" value={draft.college ?? ''} onChangeText={put('college')} maxLength={80} placeholder="The start of its name. Finds confirmed students." />
              <Labelled label="Joined">
                <Dropdown
                  title="Joined"
                  options={JOINED as readonly { key: string; label: string }[]}
                  value={draft.joined ?? ''}
                  onChange={(joined) => setDraft((d) => ({ ...d, joined, from: '', to: '' }))}
                />
              </Labelled>
            </>
          ) : null}
          <Text style={styles.label}>{people ? 'Joined between' : 'Added between'}</Text>
          <DayField label="From" value={draft.from ?? ''} optional onChange={(from) => setDraft((d) => ({ ...d, from, joined: '' }))} />
          <DayField
            label="To"
            value={draft.to ?? ''}
            optional
            error={wrong ? 'The end date is before the start date.' : undefined}
            onChange={(to) => setDraft((d) => ({ ...d, to, joined: '' }))}
          />
          <PrimaryButton label="Show" disabled={wrong} onPress={() => done(draft)} />
          <PrimaryButton label="Clear filters" variant="outline" onPress={() => done({})} />
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  fields: { gap: Spacing.three, paddingBottom: Spacing.three },
  labelled: { gap: Spacing.two },
  label: { ...Typography.caption, color: Brand.textMuted },
});
