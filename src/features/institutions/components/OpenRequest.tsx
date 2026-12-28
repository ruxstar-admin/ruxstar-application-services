import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { Spacing } from '@/constants/theme';
import { Notice } from '@/features/coaching/components/Parts';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { PassportService } from '@/services/passport-service';
import { correctionText } from '../lib/enrolment';

/** Your request to a college: waiting, or sent back with what to fix. */
export function OpenRequest({ institutionId, community }: { institutionId: string; community?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const { data, reload } = useAsyncResource(() => PassportService.colleges(token), institutionId);
  useRefetchOnFocus(reload);
  const request = data?.requests.find((r) => r.institution.id === institutionId);
  const fix = request?.status === 'correction_requested';
  const open = () => router.push({ pathname: '/(customer)/institution/join/[id]', params: { id: institutionId, ...(community ? { community } : {}) } });

  return (
    <View style={styles.wrap}>
      <Notice
        tone={fix ? 'warning' : 'info'}
        text={request && fix ? correctionText(request) : 'Pending: you asked to join as a student. The college sees nothing until it approves you, and you’ll get a notification.'}
      />
      {fix ? <PrimaryButton label="Fix and send again" onPress={open} /> : request ? <TextLink label="See or change my request" onPress={open} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: Spacing.two } });
