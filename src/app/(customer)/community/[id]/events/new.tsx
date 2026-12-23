import { useLocalSearchParams } from 'expo-router';
import { EventFormScreen } from '@/features/events/screens/EventFormScreen';

export default function NewCommunityEventRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EventFormScreen organiser={{ kind: 'community', communityId: id }} />;
}
