import { Text, View } from 'react-native';
import { Badge } from '@/components/ui/Badge';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { TextLink } from '@/components/ui/TextLink';
import { momentText } from '@/features/stays/lib/stays';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePaginated } from '@/hooks/use-paginated';
import { AdminService } from '@/services/admin-service';
import { Card, consoleStyles, errorText } from './parts';

/** Classes that have started, newest first, with how many came. */
export function ClassAttendance({ courseId }: { courseId: string }) {
  const token = useAuthToken();
  const list = usePaginated((cursor) => AdminService.classes(token, courseId, cursor));
  return (
    <Card>
      <Text style={consoleStyles.muted}>Class attendance</Text>
      {list.error && !list.items.length ? <ErrorBanner message={errorText(list.error)} onRetry={list.retry} /> : null}
      {!list.loading && !list.error && !list.items.length ? <Text style={consoleStyles.body}>No class has started yet.</Text> : null}
      {list.items.map((c) => (
        <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
          <View style={{ flex: 1 }}>
            <Text style={consoleStyles.body}>{momentText(c.startsAt)}</Text>
            <Text style={consoleStyles.muted}>{c.batch.name}</Text>
          </View>
          {c.status === 'cancelled' ? (
            <Badge label="Cancelled" tone="neutral" />
          ) : c.marked ? (
            <Badge label={`${c.present} of ${c.students} came`} tone="success" />
          ) : (
            <Badge label="Not marked" tone="warning" />
          )}
        </View>
      ))}
      {list.hasMore ? <TextLink label={list.loadingMore ? 'Loading…' : 'Show older classes'} onPress={list.loadMore} /> : null}
    </Card>
  );
}
