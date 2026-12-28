import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ListRow } from '@/components/ui/ListRow';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { InstitutionService } from '@/services/institution-service';
import type { Institution } from '@/types/institution';
import { repAccess, repNotice } from '../lib/institution';

type DeskPath =
  | '/(customer)/community/college/[id]/edit'
  | '/(customer)/community/college/[id]/proof'
  | '/(customer)/community/college/[id]/requests'
  | '/(customer)/community/college/[id]/students'
  | '/(customer)/community/college/[id]/roster'
  | '/(customer)/community/college/[id]/representatives'
  | '/(customer)/community/college/[id]/earnings'
  | '/(customer)/community/college/[id]/ambassadors'
  | '/(customer)/community/college/[id]/welcome-kit'
  | '/(customer)/community/college/[id]/certificates';

/**
 * What the institution's representatives run from its page, or from its college community's Manage tab (`communityId`, which
 * adds its club proposals).
 */
export function ManageSection({ institution, communityId }: { institution: Pick<Institution, 'id' | 'status' | 'me'>; communityId?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const access = repAccess(institution);
  const rep = institution.me.representative;
  const turnedAway = rep === 'rejected' || rep === 'revoked';
  const mine = useAsyncResource(
    () => (turnedAway ? InstitutionService.myRepresentative(token, institution.id) : Promise.resolve(null)),
    `${institution.id}:${rep}`,
  );
  if (!access.any || !rep) return null;
  const go = (pathname: DeskPath) => router.push({ pathname, params: { id: institution.id } });
  const notice = repNotice(rep, mine.data?.status === rep ? mine.data.reason : null);

  return (
    <View>
      <Section title="Manage" />
      {notice ? <Notice tone={notice.tone} text={notice.text} /> : null}
      {access.proof ? <ListRow icon="id-card-outline" title="Your proof" subtitle="Your role there and how Ruxstar can check it" onPress={() => go('/(customer)/community/college/[id]/proof')} /> : null}
      {access.edit ? <ListRow icon="create-outline" title="Edit page" subtitle="Name, address, about, logo and cover" onPress={() => go('/(customer)/community/college/[id]/edit')} /> : null}
      {access.read ? (
        <>
          <ListRow icon="person-add-outline" title="Join requests" subtitle="Students waiting for an answer" onPress={() => go('/(customer)/community/college/[id]/requests')} />
          <ListRow icon="people-outline" title="Students" subtitle="Its linked students, alumni and former students" onPress={() => go('/(customer)/community/college/[id]/students')} />
          <ListRow icon="list-outline" title="Student roster" subtitle="Your private list that join requests are compared with" onPress={() => go('/(customer)/community/college/[id]/roster')} />
          <ListRow
            icon="shield-checkmark-outline"
            title="Representatives"
            subtitle="Who runs this page, and adding someone"
            onPress={() => go('/(customer)/community/college/[id]/representatives')}
          />
          {institution.status === 'verified' ? (
            <>
              <ListRow icon="gift-outline" title="Welcome kit" subtitle="QR code, poster and announcement from Ruxstar" onPress={() => go('/(customer)/community/college/[id]/welcome-kit')} />
              <ListRow icon="star-outline" title="Campus ambassadors" subtitle="Applications to back" onPress={() => go('/(customer)/community/college/[id]/ambassadors')} />
              <ListRow icon="ribbon-outline" title="Certificates and records" subtitle="Certificates, marksheets, achievements and reviews" onPress={() => go('/(customer)/community/college/[id]/certificates')} />
            </>
          ) : null}
          {communityId ? (
            <ListRow
              icon="bulb-outline"
              title="Club proposals"
              subtitle="Clubs its students want to start"
              onPress={() => router.push({ pathname: '/(customer)/community/[id]/club-proposals', params: { id: communityId } })}
            />
          ) : null}
          {access.act ? (
            <ListRow
              icon="add-circle-outline"
              title="Start a club"
              subtitle="For its students and representatives"
              onPress={() => router.push({ pathname: '/(customer)/community/new', params: { institution: institution.id } })}
            />
          ) : null}
          <ListRow icon="wallet-outline" title="Earnings" subtitle="Its share, bank account and monthly statements" onPress={() => go('/(customer)/community/college/[id]/earnings')} />
        </>
      ) : null}
    </View>
  );
}
