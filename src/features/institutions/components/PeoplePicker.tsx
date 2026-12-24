import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { InstitutionService } from '@/services/institution-service';
import type { InstitutionPerson, Rep, StudentLink } from '@/types/institution';
import { peopleToPick } from '../lib/institution';
import { PersonRow } from './PersonRow';

/** Enough pages of linked students for any one college's picker; the list is searched on the phone. */
const MAX_PAGES = 10;

async function everyStudent(token: string, id: string): Promise<StudentLink[]> {
  const all: StudentLink[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const { items, nextCursor } = await InstitutionService.students(token, id, cursor);
    all.push(...items);
    if (!nextCursor) break;
    cursor = nextCursor;
  }
  return all;
}

/**
 * Picks one of an institution's linked students, or with `withReps` one of its verified representatives too, for a club's
 * head, or with `former` its former students too, for a certificate. `chosen` ticks the people already picked.
 */
export function PeoplePicker({
  visible,
  institutionId,
  title,
  note,
  withReps = false,
  former = false,
  chosen = [],
  onPick,
  onClose,
}: {
  visible: boolean;
  institutionId: string;
  title: string;
  note?: string;
  withReps?: boolean;
  former?: boolean;
  chosen?: string[];
  onPick: (person: InstitutionPerson) => void;
  onClose: () => void;
}) {
  const token = useAuthToken();
  const [q, setQ] = useState('');
  const people = useAsyncResource(
    async () => {
      if (!visible) return null;
      const [reps, students] = await Promise.all([
        withReps ? InstitutionService.representatives(token, institutionId).then((p) => p.items) : Promise.resolve([] as Rep[]),
        everyStudent(token, institutionId),
      ]);
      return { reps, students };
    },
    `${institutionId}:${withReps}:${visible}`,
  );
  const shown = people.data ? peopleToPick(people.data.reps, people.data.students, q, { former }) : [];

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <InputField value={q} onChangeText={setQ} placeholder="Search by name or username" autoCapitalize="none" />
      {people.error ? <ErrorBanner message={errorText(people.error)} onRetry={people.reload} /> : null}
      <View style={styles.list}>
        {people.loading && !people.data ? (
          <ActivityIndicator color={Brand.primarySoft} style={styles.loading} />
        ) : (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.rows}>
            {shown.map(({ person, line }) => (
              <PersonRow
                key={person.id}
                person={person}
                lines={[line]}
                right={chosen.includes(person.id) ? <Ionicons name="checkmark-circle" size={22} color={Brand.success} /> : undefined}
                onPress={() => onPick(person)}
              />
            ))}
            {people.data && !shown.length ? <Text style={styles.note}>{q.trim() ? 'No one by that name.' : 'No linked students yet.'}</Text> : null}
          </ScrollView>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 380 },
  rows: { gap: Spacing.two, paddingBottom: Spacing.two },
  loading: { paddingVertical: Spacing.four },
  note: { ...Typography.caption, color: Brand.textMuted },
});
