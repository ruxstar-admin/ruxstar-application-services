import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { Brand, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { errorText } from '@/features/events/lib/messages';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import type { AmbassadorPosition, StudentLink } from '@/types/institution';
import { PersonRow } from '../components/PersonRow';
import { SearchedList } from '../components/SearchedList';
import { TermSheet } from '../components/TermSheet';
import { useSearchedList } from '../hooks/use-searched-list';
import { openPositions, POSITION_LABEL } from '../lib/ambassadors';
import { studentLine } from '../lib/institution';

/**
 * A verified representative makes a linked student an ambassador without an application: position, student, last day.
 * With `replaces`, that ambassador's position goes to the student instead, in one step.
 */
export function PickAmbassadorScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id, replaces, position: handed, from, holder } = useLocalSearchParams<{ id: string; replaces?: string; position?: AmbassadorPosition; from?: string; holder?: string }>();
  const held = useAsyncResource(() => InstitutionService.ambassadors(token, id), id);
  const open = held.data ? openPositions(held.data.items) : [];
  const [picked, setPicked] = useState<AmbassadorPosition | null>(null);
  const position = replaces && handed ? handed : picked && open.includes(picked) ? picked : (open[0] ?? null);
  const list = useSearchedList<StudentLink, 'active'>('active', (q, status, cursor) => InstitutionService.students(token, id, { q, status }, cursor));
  const [student, setStudent] = useState<StudentLink | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const save = async (until: string) => {
    if (!student || !position) return;
    setSaving(true);
    setFailure(null);
    const body = { userId: student.user.id, position, until, ...(replaces ? { replaces } : {}) };
    try {
      await withActionKey('ambassador-pick', { id, body }, (idempotencyKey) => InstitutionService.pickAmbassador(token, id, body, { idempotencyKey }));
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SearchedList
      title={replaces ? 'Hand over' : 'Pick an ambassador'}
      placeholder="Search by name, username or roll number"
      intro={
        replaces && position ? (
          <Text style={styles.lead}>{`${from ?? 'The ambassador'} is ${POSITION_LABEL[position].toLowerCase()}. Their term ends now and the student you choose takes over right away.`}</Text>
        ) : position ? <ChoiceChips options={open.map((key) => ({ key, label: POSITION_LABEL[key] }))} value={position} onChange={setPicked} /> : null
      }
      filters={[{ key: 'active', label: 'Linked now' }]}
      filter="active"
      onFilter={() => undefined}
      list={holder ? { ...list, items: list.items.filter((s) => s.user.id !== holder) } : list}
      renderItem={({ item }) => <PersonRow person={item.user} lines={[studentLine(item)]} onPress={position ? () => setStudent(item) : undefined} />}
      empty={<EmptyState icon="school-outline" title="No students found" message="Only students linked to the college now can be picked." />}
    >
      {held.data && !position ? <EmptyState icon="star-outline" title="Every position is taken" message="Remove an ambassador first." /> : null}
      {student && position ? (
        <TermSheet
          title={`${student.user.name}, ${POSITION_LABEL[position].toLowerCase()}`}
          confirmLabel={replaces ? 'Hand over' : 'Make ambassador'}
          loading={saving}
          failure={failure}
          onSave={(until) => void save(until)}
          onCancel={() => {
            setStudent(null);
            setFailure(null);
          }}
        />
      ) : null}
    </SearchedList>
  );
}

const styles = StyleSheet.create({ lead: { ...Typography.body, color: Brand.textMuted } });
