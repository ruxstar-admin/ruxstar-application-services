import { useRouter } from 'expo-router';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ListRow } from '@/components/ui/ListRow';

/** The one way to start something: a community anyone can join, or a college or institution Ruxstar checks first. */
export function NewCommunitySheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const go = (path: '/(customer)/community/new' | '/(customer)/institution/new') => {
    onClose();
    router.push(path);
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title="New community">
      <ListRow icon="people-circle-outline" title="Community" subtitle="Anyone can join. You become its admin." onPress={() => go('/(customer)/community/new')} />
      <ListRow
        icon="school-outline"
        title="College or institution"
        subtitle="For its staff, with proof. Once Ruxstar checks it, it becomes its college community."
        onPress={() => go('/(customer)/institution/new')}
      />
    </BottomSheet>
  );
}
