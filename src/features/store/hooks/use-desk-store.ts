import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { storeDeskApi } from '@/services/store-service';
import type { DeskStore, StoreModule } from '@/types/store';
import { deskPermission, type DeskAction } from '../lib/module';

/** One shop or grocery store at the desk and what the signed-in person can do there. The owner can do everything. */
export function useDeskStore(storeId: string, module: StoreModule = 'shop') {
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(() => storeDeskApi(module).stores(token), `${module}-desk`);
  const store: DeskStore | undefined = data?.find((s) => s.id === storeId);
  const can = (action: DeskAction) => !!store && (store.owner || store.permissions.includes(deskPermission(module, action)));
  return { store, can, loading, error, reload };
}
