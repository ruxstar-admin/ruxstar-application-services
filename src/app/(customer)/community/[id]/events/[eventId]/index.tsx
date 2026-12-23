import { useLocalSearchParams } from 'expo-router';
import { ManageEventScreen } from '@/features/events/screens/ManageEventScreen';

export default function CommunityEventRoute() {
  const { id, eventId } = useLocalSearchParams<{ id: string; eventId: string }>();
  return <ManageEventScreen organiser={{ kind: 'community', communityId: id }} eventId={eventId} />;
}
