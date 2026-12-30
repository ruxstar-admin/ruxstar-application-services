import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { StoreMethod, StoreSetup } from '@/types/store';
import { methodFor } from '../lib/about';

interface MethodState {
  picked: { storeId: string; method: StoreMethod } | null;
  choose: (storeId: string, method: StoreMethod) => void;
}

/** Remembers delivery or pickup for a store, from its page to the cart and checkout. */
export const useMethodStore = create<MethodState>()(
  persist((set) => ({ picked: null, choose: (storeId, method) => set({ picked: { storeId, method } }) }), {
    name: 'ruxstar_store_method',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: (s) => ({ picked: s.picked }),
  }),
);

export function useMethod(storeId: string, setup: Pick<StoreSetup, 'delivery' | 'pickup'> | null | undefined): [StoreMethod, (method: StoreMethod) => void] {
  const picked = useMethodStore((s) => s.picked);
  const choose = useMethodStore((s) => s.choose);
  return [methodFor(picked, storeId, setup), (method) => choose(storeId, method)];
}
