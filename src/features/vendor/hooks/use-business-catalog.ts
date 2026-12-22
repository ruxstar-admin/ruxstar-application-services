import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { BusinessService } from '@/services/business-service';
import { useAuthStore } from '@/stores/auth-store';
import { isKnownModule } from '../lib/business-modules';
import type { BusinessCatalog } from '@/types/business';

/** Which modules are live depends on who asks (testers see switched-off ones), so the copy is kept per person. */
let cached: { userId: string | null; catalog: BusinessCatalog } | null = null;

/** The catalog changes only when the Ruxstar team switches a module, so one fetch per person per app session is enough. Pass `fresh` to re-read module state. */
export function useBusinessCatalog({ fresh = false } = {}) {
  const token = useAuthToken();
  const userId = useAuthStore((s) => s.userId);
  return useAsyncResource(async () => {
    if (cached && cached.userId === userId && !fresh) return cached.catalog;
    const catalog = await BusinessService.catalog(token);
    cached = { userId, catalog: { ...catalog, categories: catalog.categories.filter((c) => isKnownModule(c.module)) } };
    return cached.catalog;
  }, userId ?? 'signed-out');
}
