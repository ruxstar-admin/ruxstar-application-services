/** What sits under the profile header, on your profile and on other people's when they share passport entries. */
export const AREAS = [
  { key: 'feed', label: 'Feed' },
  { key: 'passport', label: 'Passport' },
] as const;

export type ProfileArea = (typeof AREAS)[number]['key'];
