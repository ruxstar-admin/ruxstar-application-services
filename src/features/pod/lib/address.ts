import type { OrderAddress } from '@/types/order';

const digits = (text: string, max: number) => text.replace(/\D/g, '').slice(0, max);

const PLACE_FIELDS: (keyof OrderAddress)[] = ['line', 'landmark', 'city', 'pincode'];

/**
 * One field typed in. Unless the pin was set on this screen, editing where the place is drops it: a pin from an earlier order
 * may be for another door, so the new address is looked up again.
 */
export const editAddress = (now: OrderAddress, field: keyof OrderAddress, text: string, pinned: boolean): OrderAddress => ({
  ...now,
  [field]: field === 'phone' ? digits(text, 10) : field === 'pincode' ? digits(text, 6) : text,
  ...(!pinned && PLACE_FIELDS.includes(field) ? { point: null } : {}),
});

/** The address with its text fields trimmed, as the API takes it. */
export const cleanAddress = (a: OrderAddress): OrderAddress => {
  const landmark = a.landmark?.trim();
  return { ...a, name: a.name.trim(), line: a.line.trim(), city: a.city.trim(), ...(landmark ? { landmark } : { landmark: undefined }) };
};
