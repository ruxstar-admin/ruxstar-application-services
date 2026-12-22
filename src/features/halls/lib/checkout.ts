import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

/** Where the checkout page sends the customer back to: a screen that steps back to the booking. */
export const hallReturn = () => Linking.createURL('/halls/paid');

/** Opens the checkout page for the advance or the balance in the system browser and waits until it sends the customer back or they close it. */
export async function openHallCheckout(url: string): Promise<void> {
  await WebBrowser.openAuthSessionAsync(url, hallReturn());
}
