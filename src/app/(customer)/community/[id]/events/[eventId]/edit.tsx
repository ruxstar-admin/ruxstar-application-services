import { useLocalSearchParams } from 'expo-router';
import { EventFormScreen } from '@/features/events/screens/EventFormScreen';

export default function EditCommunityEventRoute() {
  const { id, eventId } = useLocalSearchParams<{ id: string; eventId: string }>();
  return <EventFormScreen organiser={{ kind: 'community', communityId: id }} eventId={eventId} />;
}
