import type { BusinessModule } from './business';

export interface ReviewSummary {
  /** Over every review; null with none. */
  average: number | null;
  count: number;
  unanswered: number;
  businesses: { id: string; name: string; average: number | null; count: number; unanswered: number }[];
}

export interface Customers {
  from: string;
  to: string;
  new: number;
  returning: number;
  businesses: { id: string; name: string; new: number; returning: number }[];
}

interface VisitCounts {
  views: number;
  visitors: number;
  /** Visitors who bought after visiting, in the same days. */
  buyers: number;
}

export interface Visits extends VisitCounts {
  from: string;
  to: string;
  /** The first day visits were counted, or null before that. */
  since: string | null;
  businesses: (VisitCounts & { id: string; name: string })[];
}

/** What people do near the vendor's businesses, added up. */
export interface Demand {
  tips: { business: { id: string; name: string }; title: string; detail: string }[];
}

export interface Found {
  kind: 'order' | 'booking' | 'product' | 'invoice';
  id: string;
  module: BusinessModule;
  /** The event or course of a booking. */
  listingId: string | null;
  title: string;
  detail: string;
  business: string;
  businessId: string;
}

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

/** Paise. `earnings` is the vendor's share after refunds and delivery, as the statement adds up. */
export interface MoneyTotals {
  sales: number;
  orders: number;
  refunds: number;
  delivery: number;
  earnings: number;
}
export interface Earnings extends MoneyTotals {
  from: string;
  to: string;
  days: { day: string; sales: number; earnings: number }[];
  businesses: ({ id: string; name: string } & MoneyTotals)[];
  today: { day: string } & MoneyTotals;
}
