import type { Ionicons } from '@expo/vector-icons';
import type { Href } from 'expo-router';
import { couponShops } from '@/features/coupons/lib/coupons';
import { STORE_PATHS } from '@/features/store/lib/module';
import type { Business } from '@/types/business';

export interface CreateOption {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Where the form opens, for each business it can be for. */
  targets: { id: string; name: string; href: Href }[];
}

type Maker = Pick<Business, 'id' | 'name' | 'module' | 'suspension'>;

/** What a vendor can add straight from the dashboard, and for which of their businesses. Same as the website. */
export function createOptions(businesses: Maker[]): CreateOption[] {
  const usable = businesses.filter((b) => !b.suspension);
  const each = (list: Maker[], href: (b: Maker) => Href) => list.map((b) => ({ id: b.id, name: b.name, href: href(b) }));
  const options: CreateOption[] = [
    {
      label: 'Add product',
      icon: 'cube-outline',
      targets: each(
        usable.filter((b) => b.module === 'pod' || b.module === 'shop' || b.module === 'grocery'),
        (b) =>
          b.module === 'shop' || b.module === 'grocery'
            ? { pathname: STORE_PATHS[b.module].deskProduct, params: { id: b.id } }
            : { pathname: '/(vendor)/businesses/[id]/products', params: { id: b.id } },
      ),
    },
    {
      label: 'Create event',
      icon: 'calendar-outline',
      targets: each(
        usable.filter((b) => b.module === 'events'),
        (b) => ({ pathname: '/(vendor)/businesses/[id]/events/new', params: { id: b.id } }),
      ),
    },
    {
      label: 'New coupon',
      icon: 'pricetag-outline',
      targets: couponShops(usable).map((b) => ({ id: b.id, name: b.name, href: { pathname: '/(vendor)/coupons/new', params: { business: b.id } } })),
    },
    {
      label: 'New post',
      icon: 'create-outline',
      targets: each(usable, (b) => ({ pathname: '/(customer)/create-post', params: { kind: 'business', businessId: b.id } })),
    },
  ];
  return options.filter((o) => o.targets.length > 0);
}
