import { useCallback, useEffect } from 'react';
import { isGone, useBusinessChoiceStore } from '@/features/vendor/stores/business-choice-store';
import { useAuthStore } from '@/stores/auth-store';

/**
 * The business the vendor is looking at, remembered per person; undefined is all of them. Once `businesses` has loaded,
 * a remembered one that is no longer theirs goes back to all.
 */
export function useBusinessChoice(businesses: readonly { id: string }[] | undefined) {
  const userId = useAuthStore((s) => s.userId) ?? '';
  const picked = useBusinessChoiceStore((s) => s.byUser[userId]);
  const save = useBusinessChoiceStore((s) => s.choose);
  const gone = isGone(picked, businesses);

  useEffect(() => {
    if (gone) save(userId, undefined);
  }, [gone, save, userId]);

  const choose = useCallback((id: string | undefined) => save(userId, id), [save, userId]);
  return [gone ? undefined : picked, choose] as const;
}
