import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import type { StoreModule } from '@/types/store';
import { STORE_PATHS } from './module';

/** Where the checkout page sends the customer back to: a screen that steps back to the order. */
export const storeReturn = (module: StoreModule) => Linking.createURL(STORE_PATHS[module].paid);

/** Opens the checkout page in the system browser and waits until it sends the customer back or they close it. */
export async function openStoreCheckout(url: string, module: StoreModule): Promise<void> {
  await WebBrowser.openAuthSessionAsync(url, storeReturn(module));
}
