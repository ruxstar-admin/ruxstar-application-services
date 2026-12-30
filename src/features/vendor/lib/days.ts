/** Days in India, `YYYY-MM-DD`, both included. */
export interface Days {
  from?: string;
  to?: string;
}

export const reversed = ({ from, to }: Days) => !!from && !!to && from > to;

const label = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** What the dates button says. */
export function daysLabel({ from, to }: Days) {
  if (from && to) return from === to ? label(from) : `${label(from)} to ${label(to)}`;
  if (from) return `From ${label(from)}`;
  if (to) return `Up to ${label(to)}`;
  return 'Any date';
}
