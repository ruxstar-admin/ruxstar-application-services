import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Where someone wants to browse. `pincode` only when they typed one. */
export interface Place {
  city: string;
  pincode: string | null;
}

/** The city Discover shows, kept on this phone; null is every city. */
export const usePlaceStore = create<{ place: Place | null; setPlace: (place: Place | null) => void }>()(
  persist((set) => ({ place: null, setPlace: (place) => set({ place }) }), {
    name: 'ruxstar_place',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ place }) => ({ place }),
  }),
);

/** The chosen city, or empty for all. */
export const usePlaceCity = () => usePlaceStore((s) => s.place?.city ?? '');
