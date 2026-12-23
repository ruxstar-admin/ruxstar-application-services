import { useLocalSearchParams } from 'expo-router';
import { EventBookingsScreen } from '@/features/events/screens/EventBookingsScreen';

export default function CommunityEventAttendeesRoute() {
  const { id, eventId } = useLocalSearchParams<{ id: string; eventId: string }>();
  return <EventBookingsScreen organiser={{ kind: 'community', communityId: id }} eventId={eventId} />;
}
