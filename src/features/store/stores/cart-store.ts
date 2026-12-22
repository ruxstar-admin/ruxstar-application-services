import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useAuthStore } from '@/stores/auth-store';
import type { StoreModule } from '@/types/store';
import type { Cart } from '../lib/cart';
import { cartKey } from '../lib/module';

interface CartState {
  /** One cart per account and module on this phone, so signing in as someone else never shows theirs. */
  carts: Record<string, Cart>;
  setCart: (key: string, cart: Cart | null) => void;
}

/** The local shop and grocery carts, kept on the phone; the API has no cart. */
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      carts: {},
      setCart: (key, cart) =>
        set((state) => {
          const carts = { ...state.carts };
          if (cart) carts[key] = cart;
          else delete carts[key];
          return { carts };
        }),
    }),
    { name: 'ruxstar_store_cart', storage: createJSONStorage(() => AsyncStorage), partialize: (state) => ({ carts: state.carts }) },
  ),
);

/** The signed-in person's cart for local shops or groceries, and a setter for it. */
export function useCart(module: StoreModule): { cart: Cart | null; setCart: (cart: Cart | null) => void } {
  const key = cartKey(module, useAuthStore((s) => s.userId) ?? '');
  const cart = useCartStore((s) => s.carts[key] ?? null);
  const save = useCartStore((s) => s.setCart);
  return { cart, setCart: (next) => save(key, next) };
}
