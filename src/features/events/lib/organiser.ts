import type { Organiser } from '@/services/events-service';

export type { Organiser };

export const BUSINESS: Organiser = { kind: 'business' };

/** Where an organiser's own event screens are: a business's under the vendor app, a community's under the community. */
export function organiserPaths(organiser: Organiser, eventId: string) {
  if (organiser.kind === 'business') {
    const params = { id: eventId };
    return {
      manage: { pathname: '/(vendor)/events/[id]', params },
      edit: { pathname: '/(vendor)/events/[id]/edit', params },
      bookings: { pathname: '/(vendor)/events/[id]/bookings', params },
    } as const;
  }
  const params = { id: organiser.communityId, eventId };
  return {
    manage: { pathname: '/(customer)/community/[id]/events/[eventId]', params },
    edit: { pathname: '/(customer)/community/[id]/events/[eventId]/edit', params },
    bookings: { pathname: '/(customer)/community/[id]/events/[eventId]/attendees', params },
  } as const;
}

/** Words that change with who runs it. */
export const organiserCopy = (organiser: Organiser) =>
  organiser.kind === 'business'
    ? { share: 'Your share', cancelled: 'You cancelled this event', bookings: 'Bookings' }
    : { share: 'The college’s share', cancelled: 'This event was cancelled', bookings: 'Attendees' };
