import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import type { ApptModule } from '@/types/appointments';

/** Where the checkout page sends the customer back to: a screen that steps back to the appointment. */
export const apptReturn = (module: ApptModule) => Linking.createURL(`/appointments/${module}/paid`);

/** Opens the checkout page in the system browser and waits until it sends the customer back or they close it. */
export async function openApptCheckout(module: ApptModule, url: string): Promise<void> {
  await WebBrowser.openAuthSessionAsync(url, apptReturn(module));
}
