import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ListRow } from '@/components/ui/ListRow';
import { Brand } from '@/constants/theme';
import { Feedback } from '@/lib/haptics';

const ITEMS: { icon: keyof typeof Ionicons.glyphMap; title: string; subtitle: string; href: Href }[] = [
  { icon: 'qr-code-outline', title: 'Generate Temporary QR', subtitle: 'Pick what to share and for how long', href: '/(customer)/passport/shares/new' },
  { icon: 'share-social-outline', title: 'Share', subtitle: 'Your temporary links, and a new one', href: '/(customer)/passport/shares' },
  { icon: 'lock-closed-outline', title: 'Privacy', subtitle: 'What people see on your profile', href: '/(customer)/passport/privacy' },
  { icon: 'time-outline', title: 'Access History', subtitle: 'Who opened what you shared', href: '/(customer)/passport/access-history' },
  { icon: 'close-circle-outline', title: 'Revoke Access', subtitle: 'Stop a link, or a college', href: { pathname: '/(customer)/passport/shares', params: { revoke: '1' } } },
  { icon: 'business-outline', title: 'Manage Institution Access', subtitle: 'Your college, requests and past colleges', href: '/(customer)/passport/institutions' },
  { icon: 'scan-outline', title: 'Open a Shared Passport', subtitle: 'Scan someone’s QR or paste their link', href: '/(customer)/passport/open' },
];

/** The passport's three-dot menu. */
export function PassportMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Passport options"
        hitSlop={8}
        onPress={() => {
          Feedback.tap();
          setOpen(true);
        }}
        style={styles.button}
      >
        <Ionicons name="ellipsis-horizontal" size={22} color={Brand.text} />
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Student Passport">
        {ITEMS.map(({ href, ...item }) => (
          <ListRow
            key={item.title}
            {...item}
            onPress={() => {
              setOpen(false);
              router.push(href);
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({ button: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' } });
