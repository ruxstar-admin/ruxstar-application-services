import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '@/components/ui/Badge';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { SelectField } from '@/components/ui/SelectField';
import { TextLink } from '@/components/ui/TextLink';
import { Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { newIdempotencyKey } from '@/lib/api-client';
import { formatDateTime } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { AdminService } from '@/services/admin-service';
import { useAuthStore } from '@/stores/auth-store';
import type { CaseKind, CaseReviewer, CaseWork } from '@/types/admin';
import { useCan } from '../access';
import { reviewerLabels } from '../lib/case-work';
import { consoleStyles, errorText } from './parts';

const ACT = { kyc: 'kyc.review', post: 'reports.act', person: 'reports.act', review: 'reports.act', objection: 'orders.manage' } as const;
const NOBODY = 'Nobody';
export const NONE_MINE = 'Nothing is assigned to you';

/** Who is on these cases and whether they are late. Asks only about ones it doesn't know yet; the queue works without it. */
export function useCaseWork(kind: CaseKind, ids: string[]) {
  const token = useAuthToken();
  const [known, setKnown] = useState<Record<string, CaseWork>>({});
  const asked = useRef(new Set<string>());
  const wanted = ids.join(',');
  useEffect(() => {
    const fresh = wanted
      .split(',')
      .filter((id) => id && !asked.current.has(id))
      .slice(0, 100);
    if (!fresh.length) return;
    fresh.forEach((id) => asked.current.add(id));
    AdminService.caseWork(token, kind, fresh).then(
      (list) => setKnown((now) => ({ ...now, ...Object.fromEntries(list.map((w) => [w.id, w])) })),
      () => fresh.forEach((id) => asked.current.delete(id)),
    );
  }, [token, kind, wanted]);
  const set = useCallback((w: CaseWork) => setKnown((now) => ({ ...now, [w.id]: w })), []);
  return { known, set };
}

/** Under a case's row: late, serious, and who has it. */
export function CaseTags({ work }: { work: CaseWork | undefined }) {
  if (!work || (!work.late && work.severity !== 'high' && !work.assignee)) return null;
  return (
    <View style={styles.tags}>
      {work.late ? <Badge label="Late" tone="error" /> : work.severity === 'high' ? <Badge label="Serious" tone="warning" /> : null}
      {work.assignee ? <Badge label={work.assignee.name} tone="neutral" /> : null}
    </View>
  );
}

/** Inside an open case: decide-by time, and giving it to someone. Saves at once. Same as the website. */
export function CaseAssign({ kind, work, onChange }: { kind: CaseKind; work: CaseWork | undefined; onChange: (next: CaseWork) => void }) {
  const token = useAuthToken();
  const me = useAuthStore((s) => s.userId);
  const canAct = useCan(ACT[kind]);
  const [people, setPeople] = useState<CaseReviewer[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = work?.id;

  useEffect(() => {
    if (!id || !canAct) return;
    let live = true;
    AdminService.caseReviewers(token, kind, id).then(
      (list) => {
        if (live) setPeople(list);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [token, kind, id, canAct]);

  if (!work?.dueAt) return null;
  const labels = reviewerLabels(people ?? []);
  const now = work.assignee ? (labels.find((l) => l.id === work.assignee!.id)?.label ?? work.assignee.name) : NOBODY;

  const give = async (to: string | null) => {
    if (to === (work.assignee?.id ?? null)) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await AdminService.assignCase(token, kind, work.id, to, newIdempotencyKey()));
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.assign}>
      <Text style={consoleStyles.muted}>
        {work.late
          ? `Late. It was due by ${formatDateTime(work.dueAt)}, and a senior person is told.`
          : `Decide by ${formatDateTime(work.dueAt)}. After that a senior person is told.`}
      </Text>
      {canAct ? (
        <>
          <SelectField
            label="Assigned to"
            value={now}
            options={[NOBODY, ...labels.map((l) => l.label)]}
            disabled={busy || !people}
            onChange={(label) => {
              const to = labels.find((l) => l.label === label)?.id ?? null;
              if (to || label === NOBODY) void give(to);
            }}
          />
          {me && work.assignee?.id !== me && labels.some((l) => l.id === me) && !busy ? <TextLink label="Assign to me" onPress={() => void give(me)} /> : null}
        </>
      ) : (
        <Text style={consoleStyles.muted}>{`Assigned to ${work.assignee?.name ?? 'nobody'}`}</Text>
      )}
      {error ? <ErrorBanner message={error} /> : null}
    </View>
  );
}

const WHOSE = [
  { key: 'all', label: "Everyone's" },
  { key: 'mine', label: 'Mine' },
] as const;

/** Every waiting case, or only the ones given to you. */
export function MineFilter({ mine, onChange }: { mine: boolean; onChange: (mine: boolean) => void }) {
  return (
    <View style={styles.bleed}>
      <ChoiceChips secondary options={WHOSE} value={mine ? 'mine' : 'all'} onChange={(v) => onChange(v === 'mine')} />
    </View>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one, paddingTop: Spacing.one },
  assign: { gap: Spacing.two, paddingTop: Spacing.two },
  bleed: { marginHorizontal: -Spacing.three },
});
