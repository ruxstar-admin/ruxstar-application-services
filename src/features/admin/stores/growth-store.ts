import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { FIRST_VIEW, type GrowthView } from '../lib/growth';

interface GrowthState {
  /** What each person on this phone last looked at. */
  byUser: Record<string, GrowthView>;
  change: (userId: string, next: Partial<GrowthView>) => void;
}

export const useGrowthStore = create<GrowthState>()(
  persist(
    (set) => ({
      byUser: {},
      change: (userId, next) => set(({ byUser }) => ({ byUser: { ...byUser, [userId]: { ...(byUser[userId] ?? FIRST_VIEW), ...next } } })),
    }),
    { name: 'ruxstar_admin_growth', storage: createJSONStorage(() => AsyncStorage), partialize: ({ byUser }) => ({ byUser }) },
  ),
);
