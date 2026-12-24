import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { usePaginated } from '@/hooks/use-paginated';
import { InstitutionService } from '@/services/institution-service';
import type { InstitutionPerson, Rep, StudentLink } from '@/types/institution';
import { peopleToPick } from '../lib/institution';
import { PersonRow } from './PersonRow';

/** The API takes searches of 1 to 60 characters. */
const Q_MAX = 60;
const NONE = { items: [] as StudentLink[], nextCursor: null };

/**
 * Picks one of an institution's linked students, or with `withReps` one of its verified representatives too, for a club's
 * head, or with `former` its former students too, for a certificate. Students are searched by the API, by name, username or
 * roll number. `chosen` ticks the people already picked.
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
  const term = useDebouncedValue(q.trim(), 300);
  const reps = useAsyncResource(
    () => (visible && withReps ? InstitutionService.representatives(token, institutionId).then((p) => p.items) : Promise.resolve([] as Rep[])),
    `${institutionId}:${withReps}:${visible}`,
  );
  const students = usePaginated((cursor) =>
    visible ? InstitutionService.students(token, institutionId, { q: term || undefined, status: former ? 'all' : 'active' }, cursor) : Promise.resolve(NONE),
  );
  const { retry } = students;

  // The first page loads on mount; opening the sheet or a new search starts over.
  const searched = useRef(`${visible}|${term}`);
  useEffect(() => {
    const next = `${visible}|${term}`;
    if (searched.current === next) return;
    searched.current = next;
    retry();
  }, [visible, term, retry]);

  const shown = peopleToPick(reps.data ?? [], students.items, term, { former });
  const loading = (reps.loading && !reps.data) || students.loading;
  const failure = reps.error ?? students.error;

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <InputField value={q} onChangeText={setQ} placeholder="Search by name, username or roll number" autoCapitalize="none" maxLength={Q_MAX} />
      {failure ? (
        <ErrorBanner
          message={errorText(failure)}
          onRetry={() => {
            reps.reload();
            retry();
          }}
        />
      ) : null}
      <View style={styles.list}>
        {loading ? (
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
            {!shown.length && !failure ? <Text style={styles.note}>{term ? 'No one matches that.' : former ? 'No students yet.' : 'No linked students yet.'}</Text> : null}
            {students.loadingMore ? (
              <ActivityIndicator color={Brand.primarySoft} />
            ) : students.hasMore ? (
              <TextLink label="Show more students" onPress={students.loadMore} />
            ) : null}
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
