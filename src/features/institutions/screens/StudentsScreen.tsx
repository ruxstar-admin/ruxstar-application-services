import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import { useAuthToken } from '@/hooks/use-auth-token';
import { InstitutionService } from '@/services/institution-service';
import type { StudentLink } from '@/types/institution';
import { EnrolmentFacts } from '../components/EnrolmentFacts';
import { PersonRow } from '../components/PersonRow';
import { SearchedList } from '../components/SearchedList';
import { useSearchedList } from '../hooks/use-searched-list';
import { endText, enrolmentBadge } from '../lib/enrolment';
import { dayText, studentLine } from '../lib/institution';

const FILTERS = [
  { key: 'active', label: 'Linked now' },
  { key: 'ended', label: 'Alumni and former' },
] as const;
type Filter = (typeof FILTERS)[number]['key'];

const linesOf = (s: StudentLink) => [
  studentLine(s),
  s.startAt ? `Linked since ${dayText(s.startAt)}` : null,
  s.status === 'active' && s.courseEndAt ? `Course ends ${dayText(s.courseEndAt)}` : null,
  s.status === 'active' && !s.accessActive ? 'Not sharing their details now' : null,
  endText(s),
];

/** The institution's students, linked now or before, searched by name, username or roll number. A linked one opens their page. */
export function StudentsScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [filter, setFilter] = useState<Filter>('active');
  const list = useSearchedList<StudentLink, Filter>(filter, (q, status, cursor) => InstitutionService.students(token, id, { q, status }, cursor));
  const [past, setPast] = useState<StudentLink | null>(null);

  const open = (s: StudentLink) => {
    if (s.status !== 'active') return setPast(s);
    router.push({
      pathname: '/(customer)/community/college/[id]/student/[userId]',
      params: { id, userId: s.user.id, name: s.user.name, ...(s.courseEndAt ? { courseEndAt: s.courseEndAt } : {}) },
    });
  };
  const go = (next: () => void) => {
    setPast(null);
    next();
  };

  return (
    <SearchedList
      title="Students"
      placeholder="Search by name, username or roll number"
      filters={FILTERS}
      filter={filter}
      onFilter={setFilter}
      list={list}
      renderItem={({ item }) => {
        const badge = enrolmentBadge(item);
        return <PersonRow person={item.user} lines={linesOf(item)} right={item.status === 'active' ? undefined : <Badge label={badge.label} tone={badge.tone} />} onPress={() => open(item)} />;
      }}
      empty={
        filter === 'active' ? (
          <EmptyState icon="school-outline" title="No students yet" message="Students you approve show up here." />
        ) : (
          <EmptyState icon="school-outline" title="No alumni yet" message="Students who graduate or leave are kept here." />
        )
      }
    >
      <BottomSheet visible={past !== null} onClose={() => setPast(null)} title={past?.user.name}>
        {past ? (
          <>
            <EnrolmentFacts enrolment={past} />
            {past.user.username ? (
              <ListRow
                icon="person-circle-outline"
                title="View profile"
                onPress={() => go(() => router.push({ pathname: '/(customer)/user/[id]', params: { id: past.user.username! } }))}
              />
            ) : null}
            <ListRow
              icon="ribbon-outline"
              title="Issue a record"
              onPress={() =>
                go(() => router.push({ pathname: '/(customer)/community/college/[id]/certificates/issue', params: { id, userId: past.user.id, name: past.user.name } }))
              }
            />
          </>
        ) : null}
      </BottomSheet>
    </SearchedList>
  );
}
