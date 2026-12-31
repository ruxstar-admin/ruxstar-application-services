import { cityList } from '@/features/coupons/lib/coupons';
import { checkProfile, locationOf, profileOf, type ProfileErrors, type ProfileValues } from '@/features/vendor/lib/business-form';
import type { BusinessChange } from '@/types/admin';
import type { Business } from '@/types/business';

/** What's wrong with the phone and address; the team can't change the rest. */
export function correctionErrors(values: ProfileValues): ProfileErrors {
  const { phone, state, city, pincode } = checkProfile(values);
  return Object.fromEntries(Object.entries({ phone, state, city, pincode }).filter(([, message]) => message)) as ProfileErrors;
}

/** The map point is left out: the API keeps it, or finds the new address's own. */
const addressOf = (values: ProfileValues) => {
  const { point: _point, ...address } = locationOf(values);
  return address;
};

/** Only what changed. `cities` is what was typed, with commas between. */
export function correctionOf(business: Business, values: ProfileValues, serveAll: boolean, cities: string): BusinessChange {
  const was = profileOf(business);
  const location = addressOf(values);
  const list = cityList(cities);
  return {
    ...(values.phone !== was.phone ? { phone: values.phone } : {}),
    ...(JSON.stringify(location) !== JSON.stringify(addressOf(was)) ? { location } : {}),
    ...(business.pod && serveAll !== business.pod.serveAll ? { serveAll } : {}),
    ...(business.pod && list.join() !== business.pod.cities.join() ? { cities: list } : {}),
  };
}
