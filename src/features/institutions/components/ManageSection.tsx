import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ListRow } from '@/components/ui/ListRow';
import { Notice, Section } from '@/features/coaching/components/Parts';
import type { Institution } from '@/types/institution';
import { repAccess } from '../lib/institution';

type DeskPath =
  | '/(customer)/institution-desk/[id]/edit'
  | '/(customer)/institution-desk/[id]/proof'
  | '/(customer)/institution-desk/[id]/requests'
  | '/(customer)/institution-desk/[id]/students'
  | '/(customer)/institution-desk/[id]/representatives'
  | '/(customer)/institution-desk/[id]/earnings';

/** What the institution's representatives run from its page. */
export function ManageSection({ institution }: { institution: Institution }) {
  const router = useRouter();
  const access = repAccess(institution);
  if (!access.any) return null;
  const go = (pathname: DeskPath) => router.push({ pathname, params: { id: institution.id } });
  const rep = institution.me.representative;

  return (
    <View>
      <Section title="Manage" />
      {rep === 'revoked' ? <Notice text="Ruxstar removed you as its representative." /> : null}
      {rep === 'pending' ? <Notice tone="warning" text="Ruxstar is checking that you speak for it. You can run the page once you’re verified." /> : null}
      {rep === 'rejected' ? <Notice tone="error" text="Ruxstar couldn’t check that you speak for it. Send your proof again." /> : null}
      {access.proof ? <ListRow icon="id-card-outline" title="Your proof" subtitle="Your role there and how Ruxstar can check it" onPress={() => go('/(customer)/institution-desk/[id]/proof')} /> : null}
      {access.edit ? <ListRow icon="create-outline" title="Edit page" subtitle="Name, address, about, logo and cover" onPress={() => go('/(customer)/institution-desk/[id]/edit')} /> : null}
      {access.read ? (
        <>
          <ListRow icon="person-add-outline" title="Join requests" subtitle="Students waiting for an answer" onPress={() => go('/(customer)/institution-desk/[id]/requests')} />
          <ListRow icon="people-outline" title="Students" subtitle="Its linked students" onPress={() => go('/(customer)/institution-desk/[id]/students')} />
          <ListRow
            icon="shield-checkmark-outline"
            title="Representatives"
            subtitle="Who runs this page, and adding someone"
            onPress={() => go('/(customer)/institution-desk/[id]/representatives')}
          />
          {access.act ? (
            <ListRow
              icon="add-circle-outline"
              title="Start a club"
              subtitle="For its students and representatives"
              onPress={() => router.push({ pathname: '/(customer)/community/new', params: { institution: institution.id } })}
            />
          ) : null}
          <ListRow icon="wallet-outline" title="Earnings" subtitle="Its share, bank account and monthly statements" onPress={() => go('/(customer)/institution-desk/[id]/earnings')} />
        </>
      ) : null}
    </View>
  );
}
