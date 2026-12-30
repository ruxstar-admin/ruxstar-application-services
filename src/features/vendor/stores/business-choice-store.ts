import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface BusinessChoiceState {
  /** The business each person on this phone is looking at. Absent is all of them. */
  byUser: Record<string, string>;
  choose: (userId: string, id: string | undefined) => void;
}

/** A remembered business that is no longer theirs, once their list has loaded. */
export const isGone = (picked: string | undefined, businesses: readonly { id: string }[] | undefined) =>
  !!picked && !!businesses && !businesses.some((b) => b.id === picked);

export const useBusinessChoiceStore = create<BusinessChoiceState>()(
  persist(
    (set) => ({
      byUser: {},
      choose: (userId, id) =>
        set(({ byUser }) => {
          const next = { ...byUser };
          if (id) next[userId] = id;
          else delete next[userId];
          return { byUser: next };
        }),
    }),
    { name: 'ruxstar_vendor_business', storage: createJSONStorage(() => AsyncStorage), partialize: ({ byUser }) => ({ byUser }) },
  ),
);
