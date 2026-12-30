import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { SHEET_CLOSE_MS } from '@/constants/motion';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { ProfileCertificates } from '@/features/certificates/components/ProfileCertificates';
import { PassportTab } from '@/features/passport/components/PassportTab';
import { AREAS, type ProfileArea } from '@/features/profile/lib/areas';
import { profileLink } from '@/features/profile/lib/profile-link';
import { ProfileChecklist, type ProfileStep } from '@/features/profile/components/ProfileChecklist';
import { ProfileHeader } from '@/features/profile/components/ProfileHeader';
import { ProfilePhotoSheet } from '@/features/profile/components/ProfilePhotoSheet';
import { ProfilePosts } from '@/features/social/components/ProfilePosts';
import { ProfileShop } from '@/features/social/components/ProfileShop';
import { useFeedStore } from '@/features/social/stores/feed-store';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus';
import { Feedback } from '@/lib/haptics';
import { ProfileService } from '@/services/profile-service';
import { ROLES } from '@/constants/roles';
import { useAuthStore } from '@/stores/auth-store';

const TABS = [
  { key: 'personal', label: 'Personal' },
  { key: 'business', label: 'Business' },
] as const;

const rise = (step: number) => FadeInDown.duration(280).delay(60 * step);

export function ProfileScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const name = useAuthStore((s) => s.name) ?? '';
  const isVendor = useAuthStore((s) => s.roles.includes(ROLES.VENDOR));
  const isPartner = useAuthStore((s) => s.roles.includes(ROLES.DELIVERY));
  const isTeam = useAuthStore((s) => s.roles.includes(ROLES.ADMIN) || s.roles.includes(ROLES.RUXSTAR_STAFF));
  const addRole = useAuthStore((s) => s.addRole);
  const { data, loading, error, reload } = useAsyncResource(() => ProfileService.getMe(token));
  useRefetchOnFocus(reload);
  // Approval happens on the server, so the stored roles catch up from the profile without a fresh sign-in.
  const verifiedVendor = !!data?.badges.includes('vendor');
  const verifiedRider = !!data?.badges.includes('delivery');
  useEffect(() => {
    if (verifiedVendor) addRole(ROLES.VENDOR);
    if (verifiedRider) addRole(ROLES.DELIVERY);
  }, [verifiedVendor, verifiedRider, addRole]);
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('personal');
  const [area, setArea] = useState<ProfileArea>('feed');
  const [viewingPhoto, setViewingPhoto] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [workOpen, setWorkOpen] = useState(false);
  // Only a pull shows the spinner; focus refetches stay silent.
  const [pulled, setPulled] = useState(false);
  if (pulled && !loading) setPulled(false);
  const [refreshes, setRefreshes] = useState(0);
  const postsVersion = useFeedStore((s) => s.version);

  const refresh = () => {
    Feedback.tap();
    setPulled(true);
    setRefreshes((n) => n + 1);
    reload();
  };

  const share = () => {
    setMenuOpen(false);
    if (!data) return;
    const message = `${name} on Ruxstar: ${profileLink(data.username)}`;
    // iOS won't open its share sheet while the menu is still closing.
    setTimeout(() => Share.share({ message, title: name }).catch(() => undefined), SHEET_CLOSE_MS);
  };

  const openStep = (step: ProfileStep) => {
    if (step === 'photo') setViewingPhoto(true);
    else router.push({ pathname: '/(customer)/edit-profile', params: { focus: step } });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.topBar}>
        <Text style={styles.title}>Profile</Text>
        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Saved posts"
            hitSlop={12}
            onPress={() => {
              Feedback.tap();
              router.push('/(customer)/saved');
            }}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Ionicons name="bookmark-outline" size={23} color={Brand.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            hitSlop={12}
            onPress={() => {
              Feedback.tap();
              router.push('/(customer)/settings');
            }}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Ionicons name="settings-outline" size={24} color={Brand.text} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={pulled && loading}
            onRefresh={refresh}
            tintColor={Brand.primarySoft}
            colors={[Brand.primary]}
            progressBackgroundColor={Brand.surface}
          />
        }
      >
        <AsyncBoundary loading={loading} error={error} hasData={!!data} onRetry={reload} skeletonRows={3}>
          {data ? (
            <>
              <ProfileHeader
                profile={data}
                name={name}
                onEditPhoto={() => setViewingPhoto(true)}
                onOpenPeople={(side) => router.push({ pathname: '/(customer)/people/[id]', params: { id: data.id, side, title: `@${data.username}` } })}
              />

              <Animated.View entering={rise(3)} style={styles.actions}>
                <View style={styles.grow}>
                  <PrimaryButton label="Edit profile" variant="outline" onPress={() => router.push('/(customer)/edit-profile')} />
                </View>
                {isVendor || isPartner || isTeam ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={isTeam ? 'Admin console and work' : 'Shop and delivery'}
                    onPress={() => {
                      Feedback.tap();
                      setWorkOpen(true);
                    }}
                    style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
                  >
                    <Ionicons name="grid-outline" size={22} color={Brand.text} />
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Profile options"
                  onPress={() => {
                    Feedback.tap();
                    setMenuOpen(true);
                  }}
                  style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
                >
                  <Ionicons name="ellipsis-horizontal" size={22} color={Brand.text} />
                </Pressable>
              </Animated.View>

              <Animated.View entering={rise(4)}>
                <ProfileChecklist profile={data} onStep={openStep} />
              </Animated.View>

              {data.certificates?.length ? (
                <Animated.View entering={rise(4)}>
                  <ProfileCertificates certificates={data.certificates} mine />
                </Animated.View>
              ) : null}

              <Animated.View entering={rise(5)} style={styles.tabs}>
                <SegmentedTabs options={AREAS} value={area} onChange={setArea} />
                {isVendor && area === 'feed' ? <SegmentedTabs options={TABS} value={tab} onChange={setTab} /> : null}
                {area === 'passport' ? (
                  <PassportTab key={`passport-${refreshes}`} />
                ) : !isVendor || tab === 'personal' ? (
                  <ProfilePosts
                    key={`personal-${postsVersion}-${refreshes}`}
                    owner={data.id}
                    kind="personal"
                    empty={{
                      icon: 'images-outline',
                      title: 'No posts yet',
                      message: 'Photos and posts you share will appear here.',
                      actionLabel: 'Create a post',
                      onAction: () => router.push('/(customer)/create-post'),
                    }}
                  />
                ) : (
                  <>
                  <ProfileShop key={`shop-${refreshes}`} owner={data.id} />
                  <ProfilePosts
                    key={`business-${postsVersion}-${refreshes}`}
                    owner={data.id}
                    kind="business"
                    empty={{
                      icon: 'storefront-outline',
                      title: 'No business posts yet',
                      message: 'Post offers and updates from the vendor portal.',
                      actionLabel: 'Open vendor portal',
                      onAction: () => router.push('/(vendor)/(tabs)/dashboard'),
                    }}
                  />
                  </>
                )}
              </Animated.View>

              <BottomSheet visible={workOpen} onClose={() => setWorkOpen(false)}>
                {isTeam ? (
                  <ListRow
                    icon="shield-outline"
                    title="Admin console"
                    onPress={() => {
                      setWorkOpen(false);
                      router.dismissTo('/(admin)/(tabs)');
                    }}
                  />
                ) : null}
                {isVendor ? (
                  <ListRow
                    icon="storefront-outline"
                    title="Shop"
                    onPress={() => {
                      setWorkOpen(false);
                      router.push('/(vendor)/(tabs)/dashboard');
                    }}
                  />
                ) : null}
                {isPartner ? (
                  <ListRow
                    icon="bicycle-outline"
                    title="Delivery"
                    onPress={() => {
                      setWorkOpen(false);
                      router.push('/(customer)/settings/delivery');
                    }}
                  />
                ) : null}
              </BottomSheet>

              <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)}>
                <ListRow icon="share-social-outline" title="Share profile" onPress={share} />
                <ListRow
                  icon="camera-outline"
                  title={data.avatarUrl ? 'Change profile photo' : 'Add a profile photo'}
                  onPress={() => {
                    setMenuOpen(false);
                    setViewingPhoto(true);
                  }}
                />
              </BottomSheet>

              <ProfilePhotoSheet
                visible={viewingPhoto}
                onClose={() => setViewingPhoto(false)}
                name={name}
                avatarUrl={data.avatarUrl}
                onChanged={reload}
              />
            </>
          ) : null}
        </AsyncBoundary>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Brand.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.three, paddingVertical: Spacing.three },
  title: { ...Typography.title, color: Brand.text },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.four },
  pressed: { opacity: 0.6 },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.three },
  actions: { flexDirection: 'row', gap: Spacing.two },
  grow: { flex: 1 },
  iconButton: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: Brand.border, alignItems: 'center', justifyContent: 'center' },
  iconButtonPressed: { backgroundColor: Brand.surfaceAlt, transform: [{ scale: 0.94 }] },
  tabs: { gap: Spacing.three },
});
