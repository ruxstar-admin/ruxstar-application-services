import { useEffect, useRef, useState } from 'react';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { usePaginated } from '@/hooks/use-paginated';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import type { Page } from '@/types/social';

/** A list the API searches and filters: it loads again a moment after typing stops, or at once when `filter` changes. */
export function useSearchedList<T, F extends string>(filter: F, load: (term: string, filter: F, cursor?: string) => Promise<Page<T>>) {
  const [q, setQ] = useState('');
  const term = useDebouncedValue(q.trim(), 300);
  const list = usePaginated((cursor) => load(term, filter, cursor));
  const { retry, refresh } = list;
  useRefetchOnFocus(refresh);
  const inputs = `${filter}:${term}`;
  const loaded = useRef(inputs);
  useEffect(() => {
    if (loaded.current === inputs) return;
    loaded.current = inputs;
    retry();
  }, [inputs, retry]);
  return { ...list, q, setQ, term };
}
