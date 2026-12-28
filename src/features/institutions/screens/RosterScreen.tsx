import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { DayField } from '@/features/certificates/components/DayField';
import { dayOf } from '@/features/certificates/lib/certificates';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import type { RosterEntry, RosterStatus } from '@/types/institution';
import { SearchedList } from '../components/SearchedList';
import { useSearchedList } from '../hooks/use-searched-list';
import { checkRosterRow, ROSTER_STATUS, ROSTER_STATUS_OPTIONS, rosterDraftOf } from '../lib/enrolment';

type Filter = RosterStatus | 'all';
const FILTERS: { key: Filter; label: string }[] = [{ key: 'all', label: 'All' }, ...ROSTER_STATUS_OPTIONS];

/** Adds one student to the roster, or edits or removes `entry`. */
function RosterSheet({ institutionId, entry, onDone, onClose }: { institutionId: string; entry: RosterEntry | null; onDone: () => void; onClose: () => void }) {
  const token = useAuthToken();
  const [draft, setDraft] = useState(() => rosterDraftOf(entry ?? undefined));
  const [checked, setChecked] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const { row, errors: problems } = checkRosterRow(draft);
  const errors = checked ? problems : {};
  const set = (field: keyof typeof draft) => (value: string) => setDraft((d) => ({ ...d, [field]: value }));

  const run = async (work: () => Promise<string | null>) => {
    setBusy(true);
    setFailure(null);
    try {
      const refused = await work();
      if (refused) {
        Feedback.error();
        setFailure(refused);
        return;
      }
      Feedback.success();
      onDone();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    setChecked(true);
    if (Object.keys(problems).length) return;
    void run(async () => {
      if (entry) {
        await withActionKey('roster-edit', { id: entry.id, row }, (idempotencyKey) => InstitutionService.updateRoster(token, institutionId, entry.id, row, { idempotencyKey }));
        return null;
      }
      const result = await withActionKey('roster-add', { institutionId, row }, (idempotencyKey) => InstitutionService.addToRoster(token, institutionId, [row], { idempotencyKey }));
      return result.rows[0]?.status === 'error' ? result.rows[0].errors.join(' ') || 'That row could not be saved.' : null;
    });
  };

  const remove = () =>
    run(async () => {
      if (entry) await withActionKey('roster-remove', entry.id, (idempotencyKey) => InstitutionService.removeFromRoster(token, institutionId, entry.id, { idempotencyKey }));
      return null;
    });

  if (removing) {
    return (
      <BottomSheet visible onClose={onClose} title="Remove from the roster?">
        <Text style={styles.small}>Their link to your college doesn’t change. A new request with this roll number won’t match any more.</Text>
        {failure ? <ErrorBanner message={failure} /> : null}
        <PrimaryButton label="Remove" onPress={() => void remove()} loading={busy} />
        <PrimaryButton label="Cancel" variant="outline" onPress={() => setRemoving(false)} disabled={busy} />
      </BottomSheet>
    );
  }
  return (
    <BottomSheet visible onClose={onClose} title={entry ? 'Edit roster row' : 'Add to the roster'}>
      <InputField label="Roll number" value={draft.rollNo} onChangeText={set('rollNo')} autoCapitalize="characters" maxLength={40} error={errors.rollNo} />
      <InputField label="Course" value={draft.course} onChangeText={set('course')} maxLength={80} error={errors.course} />
      <InputField label="Batch" value={draft.batch} onChangeText={set('batch')} placeholder="Like 2023-2027" maxLength={40} error={errors.batch} />
      <InputField label="Student’s name (optional)" value={draft.studentName} onChangeText={set('studentName')} maxLength={120} />
      <DayField label="Course end date (optional)" value={draft.courseEndDate} onChange={set('courseEndDate')} future optional error={errors.courseEndDate} />
      <View style={styles.chips}>
        <ChoiceChips options={ROSTER_STATUS_OPTIONS} value={draft.status} onChange={(status) => setDraft((d) => ({ ...d, status }))} secondary />
      </View>
      {failure ? <ErrorBanner message={failure} /> : null}
      <PrimaryButton label="Save" onPress={save} loading={busy} />
      {entry ? <ListRow icon="trash-outline" title="Remove from the roster" destructive onPress={() => setRemoving(true)} /> : null}
    </BottomSheet>
  );
}

/** The college's private list of students, which join requests are compared with. Verified representatives only. */
export function RosterScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [filter, setFilter] = useState<Filter>('all');
  const list = useSearchedList<RosterEntry, Filter>(filter, (q, status, cursor) => InstitutionService.roster(token, id, { q, status: status === 'all' ? undefined : status }, cursor));
  const [open, setOpen] = useState<RosterEntry | 'new' | null>(null);

  return (
    <SearchedList
      title="Student roster"
      intro={
        <>
          <Text style={styles.small}>Private to your college’s representatives. Join requests are compared with it by roll number, course and batch.</Text>
          <PrimaryButton label="Add a student" variant="outline" onPress={() => setOpen('new')} />
        </>
      }
      placeholder="Search by name or roll number"
      filters={FILTERS}
      filter={filter}
      onFilter={setFilter}
      list={list}
      renderItem={({ item }) => {
        const status = ROSTER_STATUS[item.status];
        const lines = [`${item.course} · ${item.batch}`, item.courseEndDate ? `Course ends ${dayOf(item.courseEndDate)}` : null].filter(Boolean);
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[item.rollNo, item.studentName, ...lines, status.label].filter(Boolean).join(', ')}
            onPress={() => setOpen(item)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.text}>
              <Text style={styles.title}>{[item.rollNo, item.studentName].filter(Boolean).join(' · ')}</Text>
              {lines.map((l) => (
                <Text key={l} style={styles.small}>
                  {l}
                </Text>
              ))}
            </View>
            <Badge label={status.label} tone={status.tone} />
          </Pressable>
        );
      }}
      empty={<EmptyState icon="list-outline" title="No roster yet" message="Without one you check each request yourself. Add students here to see which requests match." />}
    >
      {open ? (
        <RosterSheet
          institutionId={id}
          entry={open === 'new' ? null : open}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            list.refresh();
          }}
        />
      ) : null}
    </SearchedList>
  );
}

const styles = StyleSheet.create({
  small: { ...Typography.caption, color: Brand.textMuted },
  chips: { marginHorizontal: -Spacing.three },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  pressed: { opacity: 0.8 },
  text: { flex: 1, gap: 2 },
  title: { ...Typography.bodyStrong, fontSize: 15, color: Brand.text },
});
