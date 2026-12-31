import type { CaseReviewer } from '@/types/admin';

/** "Priya Shah (Support lead)" for each person, numbered when two would read the same. */
export function reviewerLabels(people: readonly CaseReviewer[]): { id: string; label: string }[] {
  const seen = new Map<string, number>();
  return people.map((p) => {
    const label = `${p.name} (${p.title})`;
    const n = (seen.get(label) ?? 0) + 1;
    seen.set(label, n);
    return { id: p.id, label: n === 1 ? label : `${label} ${n}` };
  });
}
