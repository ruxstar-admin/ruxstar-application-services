import { useEffect } from 'react';
import { useAuthToken } from '@/hooks/use-auth-token';
import { apiPost } from '@/lib/api-client';
import { visitorId } from '@/lib/device';

/** Counts that this business's public page was opened, once each time it opens. A missed count never disturbs the page. */
export function useVisit(businessId: string | undefined) {
  const token = useAuthToken();
  useEffect(() => {
    if (!businessId) return;
    visitorId()
      .then((device) => apiPost(`/v1/vendor/businesses/${encodeURIComponent(businessId)}/visit`, { device }, token))
      .catch(() => undefined);
  }, [businessId, token]);
}
