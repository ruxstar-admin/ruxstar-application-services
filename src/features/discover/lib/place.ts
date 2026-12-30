/** What someone typed for where to browse: a city, a PIN code to look up, or neither. */
export function readPlace(text: string): { city: string } | { pincode: string } | null {
  const typed = text.trim().replace(/\s+/g, ' ');
  if (/^\d/.test(typed)) {
    const pincode = typed.replace(/ /g, '');
    return /^[1-9]\d{5}$/.test(pincode) ? { pincode } : null;
  }
  return typed.length >= 2 ? { city: typed.slice(0, 60) } : null;
}
