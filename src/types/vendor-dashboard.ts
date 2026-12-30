import type { BusinessModule } from './business';

export interface OrderCounts {
  new: number;
  active: number;
}

export interface TodoItem {
  id: string;
  kind: 'accept' | 'deliver' | 'return' | 'sending' | 'visit' | 'payout';
  module: BusinessModule | null;
  /** The venue of a visit. */
  listingId: string | null;
  business: string | null;
  title: string;
  next: string;
  dueAt: string | null;
  overdue: boolean;
}

export interface Highlights {
  module: BusinessModule;
  lines: { label: string; value: number; of: number | null }[];
}

export interface UpcomingItem {
  module: BusinessModule;
  id: string;
  /** The event or course, for its list of people. */
  listingId: string | null;
  business: string;
  title: string;
  detail: string | null;
  /** `YYYY-MM-DD` in India. */
  day: string;
  /** Null for a check-in, which is any time that day. */
  startsAt: string | null;
  endsAt: string | null;
}

export interface StockPart {
  count: number;
  items: { product: string; variant: string | null; left: number }[];
}
export interface StockAlert {
  business: { id: string; name: string };
  module: 'shop' | 'grocery';
  lowStockAt: number;
  out: StockPart;
  low: StockPart;
}

export interface VendorAlert {
  id: string;
  type: string;
  title: string;
  body: string;
  link: { screen: string; id: string };
  read: boolean;
  createdAt: string;
}
