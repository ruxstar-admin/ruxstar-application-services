import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ListRow } from '@/components/ui/ListRow';
import { Brand, Spacing } from '@/constants/theme';
import { useAuthToken } from '@/hooks/use-auth-token';
import { createLogger } from '@/lib/logger';
import { AuthService } from '@/services/auth-service';
import { useAuthStore } from '@/stores/auth-store';
import { allows, useAccess, within, type Need, type Scope } from '../access';
import { ConsoleScreen, consoleStyles } from '../components/parts';
import { IconTile, TileCard, cellWidth, tileCardInner, type Icon, type Tint } from '../components/tiles';

const log = createLogger('console');

/** A tile shows when the person has any of `needs`, the same check its screen makes. */
interface Item extends Scope {
  label: string;
  icon: Icon;
  href: Href;
  needs: Need[];
}

const SECTIONS: { title: string; icon: Icon; tint: Tint; items: Item[] }[] = [
  {
    title: 'People & safety',
    icon: 'people-outline',
    tint: 'blue',
    items: [
      { label: 'People', icon: 'people-outline', href: '/(admin)/(tabs)/people', needs: ['users.view'], closed: 'city' },
      { label: 'Staff', icon: 'shield-outline', href: '/(admin)/staff', needs: ['leads'] },
      { label: 'Approvals', icon: 'checkmark-done-outline', href: '/(admin)/approvals', needs: ['leads', 'approvals.decide', 'modules.manage', 'payouts.manage'] },
      { label: 'Verification', icon: 'shield-checkmark-outline', href: '/(admin)/(tabs)/kyc', needs: ['kyc.view'], closed: 'city' },
      { label: 'Reports', icon: 'flag-outline', href: '/(admin)/(tabs)/reports', needs: ['reports.view', 'orders.view'] },
      { label: 'Help tickets', icon: 'help-buoy-outline', href: '/(admin)/support', needs: ['support.view'], closed: 'city' },
    ],
  },
  {
    title: 'Businesses',
    icon: 'storefront-outline',
    tint: 'purple',
    items: [
      { label: 'Businesses', icon: 'storefront-outline', href: '/(admin)/businesses', needs: ['businesses.view'] },
      { label: 'Events', icon: 'ticket-outline', href: '/(admin)/events', needs: ['businesses.view'], module: 'events' },
      { label: 'Courses', icon: 'school-outline', href: '/(admin)/coaching', needs: ['businesses.view'], module: 'coaching' },
      { label: 'Grounds', icon: 'football-outline', href: '/(admin)/grounds', needs: ['businesses.view'], module: 'turf' },
      { label: 'Sports list', icon: 'list-outline', href: '/(admin)/sports', needs: ['businesses.view'], module: 'turf' },
      { label: 'PGs & hostels', icon: 'bed-outline', href: '/(admin)/properties', needs: ['businesses.view'], module: 'stays' },
      { label: 'Facilities', icon: 'list-outline', href: '/(admin)/facilities', needs: ['businesses.view'], module: 'stays' },
      { label: 'Salons & spas', icon: 'cut-outline', href: { pathname: '/(admin)/places/[module]', params: { module: 'salon' } }, needs: ['businesses.view'], module: 'salon' },
      { label: 'Clinics', icon: 'medkit-outline', href: { pathname: '/(admin)/places/[module]', params: { module: 'clinic' } }, needs: ['businesses.view'], module: 'clinic' },
      { label: 'Function halls', icon: 'business-outline', href: '/(admin)/venues', needs: ['businesses.view'], module: 'halls' },
      { label: 'Gyms', icon: 'barbell-outline', href: '/(admin)/gyms', needs: ['businesses.view'], module: 'gym' },
      { label: 'Objections', icon: 'shield-outline', href: '/(admin)/objections', needs: ['orders.view'], module: 'stays' },
      { label: 'Hostel complaints', icon: 'flag-outline', href: '/(admin)/complaints', needs: ['orders.view'], module: 'stays' },
      { label: 'Local shops', icon: 'storefront-outline', href: '/(admin)/stores', needs: ['businesses.view'], module: 'shop' },
      { label: 'Shop products', icon: 'pricetags-outline', href: '/(admin)/store-products', needs: ['businesses.view'], module: 'shop' },
      { label: 'Shop orders', icon: 'bag-handle-outline', href: '/(admin)/store-orders', needs: ['orders.view'], module: 'shop' },
      { label: 'Grocery stores', icon: 'basket-outline', href: '/(admin)/grocery-stores', needs: ['businesses.view'], module: 'grocery' },
      { label: 'Grocery products', icon: 'nutrition-outline', href: '/(admin)/grocery-products', needs: ['businesses.view'], module: 'grocery' },
      { label: 'Grocery orders', icon: 'cart-outline', href: '/(admin)/grocery-orders', needs: ['orders.view'], module: 'grocery' },
      { label: 'Deliveries', icon: 'bicycle-outline', href: '/(admin)/deliveries', needs: ['orders.view'] },
      { label: 'Freelancers', icon: 'color-palette-outline', href: '/(admin)/freelancers', needs: ['businesses.view'], module: 'gigs' },
      { label: 'Gigs', icon: 'briefcase-outline', href: '/(admin)/gig-listings', needs: ['businesses.view'], module: 'gigs' },
      { label: 'Freelance orders', icon: 'file-tray-full-outline', href: '/(admin)/gig-orders', needs: ['orders.view'], module: 'gigs' },
      { label: 'Banned categories', icon: 'ban-outline', href: '/(admin)/banned', needs: ['businesses.view'], module: ['shop', 'grocery'] },
    ],
  },
  {
    title: 'Money',
    icon: 'wallet-outline',
    tint: 'green',
    items: [
      { label: 'Earnings', icon: 'trending-up-outline', href: '/(admin)/earnings', needs: ['payouts.view'], closed: 'limited' },
      { label: 'Payouts', icon: 'wallet-outline', href: '/(admin)/payouts', needs: ['payouts.view'], closed: 'limited' },
      { label: 'Refunds', icon: 'wallet-outline', href: '/(admin)/refunds', needs: ['orders.view'], closed: 'limited' },
      { label: 'Hall deposits', icon: 'business-outline', href: '/(admin)/hall-deposits', needs: ['orders.view'], module: 'halls' },
      { label: 'Invoices', icon: 'document-text-outline', href: '/(admin)/invoices', needs: ['orders.view'], closed: 'limited' },
      { label: 'GST', icon: 'calculator-outline', href: '/(admin)/gst', needs: ['modules.view'], closed: 'limited' },
      { label: 'Coupons', icon: 'pricetag-outline', href: '/(admin)/coupons', needs: ['coupons.view'], closed: 'limited' },
    ],
  },
  {
    title: 'Settings',
    icon: 'settings-outline',
    tint: 'amber',
    items: [
      { label: 'Modules', icon: 'apps-outline', href: '/(admin)/modules', needs: ['modules.view'], closed: 'city' },
      { label: 'Audit log', icon: 'time-outline', href: '/(admin)/audit', needs: ['audit.view'], closed: 'limited' },
    ],
  },
  {
    title: 'Your account',
    icon: 'person-circle-outline',
    tint: 'purple',
    items: [
      { label: 'Password', icon: 'key-outline', href: '/(admin)/password', needs: [null] },
      { label: 'Sessions', icon: 'phone-portrait-outline', href: '/(admin)/sessions', needs: [null] },
    ],
  },
];

const COLUMNS = 4;

export function MoreScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const access = useAccess();
  const { width } = useWindowDimensions();
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const name = useAuthStore((s) => s.name);
  const [confirming, setConfirming] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const tileWidth = cellWidth(tileCardInner(width, true), COLUMNS);

  const sections = SECTIONS.map((s) => ({ ...s, items: s.items.filter((item) => within(access, item) && item.needs.some((need) => allows(access, need))) })).filter((s) => s.items.length > 0);

  const logOut = async () => {
    setLoggingOut(true);
    // The server session is ended best-effort; the local session always ends.
    await AuthService.logout(token, refreshToken).catch(() => log.warn('server logout failed'));
    clearAuth();
  };

  return (
    <ConsoleScreen title="More" subtitle={[name, access.admin ? 'Admin' : access.title].filter(Boolean).join(' · ')}>
      <ScrollView contentContainerStyle={consoleStyles.list} showsVerticalScrollIndicator={false}>
        {sections.map((s) => (
          <TileCard key={s.title} title={s.title} icon={s.icon} tint={s.tint} flat>
            {s.items.map((item) => (
              <IconTile key={item.label} icon={item.icon} label={item.label} tint={s.tint} width={tileWidth} onPress={() => router.push(item.href)} />
            ))}
          </TileCard>
        ))}
        <View style={styles.logOut}>
          <ListRow icon="home-outline" title="Open Ruxstar app" subtitle="Feed, Discover, orders and your profile" onPress={() => router.push('/(customer)/(tabs)')} />
          <ListRow icon="log-out-outline" title="Log out" destructive onPress={() => setConfirming(true)} />
        </View>
      </ScrollView>

      <ConfirmSheet
        visible={confirming}
        title="Log out?"
        message="You will need your password or a one-time code to log back in."
        confirmLabel="Log out"
        loading={loggingOut}
        onConfirm={logOut}
        onCancel={() => setConfirming(false)}
      />
    </ConsoleScreen>
  );
}

const styles = StyleSheet.create({
  logOut: { paddingTop: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Brand.border },
});
