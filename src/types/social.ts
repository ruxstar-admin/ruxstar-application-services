import type { ApptModule } from './appointments';
import type { Rating } from './review';
import type { ProductCard, StorePhoto } from './store';

export interface Page<T> {
  items: T[];
  /** Pass back to load the next page; null when there are no more. */
  nextCursor: string | null;
}

export interface Author {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  /** Shows the "Store" tag next to the name. */
  isVendor: boolean;
  /** Identity verified by Ruxstar: the tick next to the name. */
  verified: boolean;
}

/** Business posts come from the vendor portal and show on the Business tab. */
export type PostKind = 'personal' | 'business';

/** Width and height let the card keep the photo's space before it loads. */
export interface PostPhoto {
  url: string;
  width: number;
  height: number;
  /** Narrower copies of the same photo, for small tiles. */
  smaller?: { url: string; width: number; height: number }[];
}

/** The business a business post is for. `orderable` when it is a live print shop taking orders. */
export interface PostBusiness {
  id: string;
  name: string;
  module: string;
  orderable: boolean;
  /** Its public page in its module while people can open it; null when closed or it has several. */
  listing?: string | null;
}

/** The one button a post shows for its item. */
export type OfferAction = 'buy' | 'cart' | 'customize' | 'enroll' | 'demo' | 'rooms' | 'slot' | 'hire' | 'book' | 'dates' | 'join';

/** Something a business sells now. `id` is the item, `page` what its public page opens by. */
export interface Offer {
  id: string;
  page: string;
  title: string;
  photo: StorePhoto | null;
  price: number | null;
  mrp: number | null;
  per: 'page' | 'unit' | 'month' | 'night' | 'slot' | 'session' | null;
  rating: Rating;
  available: boolean;
  whyNot: string | null;
  actions: OfferAction[];
  /** Local shops and groceries: the product's card, with its choices. */
  product: ProductCard | null;
}
export type PostOffer = Offer & { action: OfferAction };

/** What a business post led to. Orders count for the last post the customer opened, within 7 days. */
export interface PostStats {
  since: string;
  views: number;
  productClicks: number;
  shopVisits: number;
  orders: number;
  earned: number;
  conversion: number | null;
}

/** The event a business or community post links to. */
export interface PostEvent {
  id: string;
  title: string;
  startsAt: string;
  status: 'open' | 'sold_out' | 'ended' | 'cancelled';
}

/** The kinds of phone alert someone can turn off. Orders are always on. */
export type AlertKind = 'community' | 'messages' | 'offers';
export type AlertPreferences = Record<AlertKind, boolean> & { orders: true };

export interface Interests {
  picked: string[];
  options: { key: string; label: string }[];
}

export type FeedTab = 'for_you' | 'following';

/** `members`: a community post only its current members see. Everything outside a community is `public`. */
export type PostVisibility = 'public' | 'members';

export interface Post {
  id: string;
  author: Author;
  kind: PostKind;
  business: PostBusiness | null;
  text: string;
  photos: PostPhoto[];
  createdAt: string;
  editedAt: string | null;
  likes: number;
  comments: number;
  likedByMe: boolean;
  savedByMe: boolean;
  mine: boolean;
  /** The community it was posted in; null for the feed. */
  communityId: string | null;
  /** That community's name, for the line above the post. */
  community?: { id: string; name: string } | null;
  event?: PostEvent | null;
  /** What the business sells that it is about, at today's price and stock. */
  offer?: PostOffer | null;
  visibility: PostVisibility;
  /** Pinned by the community's admins: it shows under Announcements and its members were told. */
  announcement: boolean;
}

/** Someone in a followers, following or blocked list. */
export interface Person extends Author {
  followedByMe: boolean;
  /** The signed-in user, who has no Follow button. */
  me: boolean;
}

/** You and someone else. */
export interface Relation {
  following: boolean;
  followsMe: boolean;
  blockedByMe: boolean;
  counts: { followers: number; following: number };
}

export const USER_REPORT_REASONS = [
  { key: 'spam', label: 'Spam' },
  { key: 'fake', label: 'Fake account or pretending to be someone' },
  { key: 'abuse', label: 'Rude or abusive behaviour' },
  { key: 'scam', label: 'Scam or asking for money' },
  { key: 'other', label: 'Something else' },
] as const;

export type UserReportReason = (typeof USER_REPORT_REASONS)[number]['key'];

export interface Comment {
  id: string;
  author: Author;
  text: string;
  createdAt: string;
  editedAt: string | null;
  mine: boolean;
}

export type NotificationKind = 'employment' | 'order' | 'class' | 'social' | 'account';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  /** What happened, like `post.mention` or `order.updated`. Picks the icon. */
  type?: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  /** Where tapping it goes. */
  postId?: string;
  /** A verification decision: tapping opens the Verification screen. */
  verification?: boolean;
  /** A delivery partner decision, or news about a delivery (those are handled in the Ruxstar Delivery app): tapping opens Delivery verification. */
  deliveryVerification?: boolean;
  /** A hold on one of your businesses, or its lifting: tapping opens it in the vendor portal. */
  businessId?: string;
  /** A design still waiting for your answer, with its picture. */
  design?: { orderId: string; pictureId: string; url: string; answerBy: string };
  /** News about your print order: tapping opens it. */
  orderId?: string;
  /** Staff: a help ticket sent up to you because it's late. */
  consoleTicketId?: string;
  /** Staff: the queue a late case waits in, like `kyc` or `post`. */
  consoleQueue?: string;
  /** Your post Ruxstar removed: tapping starts an appeal. */
  appealPostId?: string;
  /** A new or cancelled order to your shop: tapping opens it in the vendor portal. */
  shopOrderId?: string;
  /** A new follower: tapping opens their profile. */
  profileId?: string;
  /** A withdrawal arrived or failed: tapping opens Payments in the vendor portal. */
  payments?: boolean;
  /** A team invite, or news about a team you're on: tapping opens it in Work. */
  workId?: string;
  /** Someone joined or left your team: tapping opens that business's team. */
  teamBusinessId?: string;
  /** A new order at a shop you work at: tapping opens it in Work. */
  workOrderId?: string;
  /** A new review of your shop: tapping opens its reviews in the vendor portal. */
  reviewsBusinessId?: string;
  /** A new review at a shop you work at: tapping opens its reviews in Work (the id is your place there). */
  workReviewsId?: string;
  /** Ruxstar replied to or resolved your help ticket: tapping opens it. */
  supportTicketId?: string;
  /** An event's page, such as a waitlist place opening up. */
  eventId?: string;
  /** Your tickets for an event: tapping opens them. */
  eventOrderId?: string;
  /** One of your events in the vendor portal. */
  vendorEventId?: string;
  /** A course's page. */
  courseId?: string;
  /** Your enrolment or demo class changed, or the coach sent a message: tapping opens it. */
  coachingOrderId?: string;
  /** One of your courses in the vendor portal. */
  vendorCourseId?: string;
  /** A batch you run or teach: tapping opens its classes. */
  batchId?: string;
  /** A ground's page. */
  groundId?: string;
  /** Your ground booking changed: tapping opens it. */
  turfOrderId?: string;
  /** A ground you own or work at: tapping opens its board. */
  deskGroundId?: string;
  /** A PG or hostel's page. */
  stayPropertyId?: string;
  /** Your PG or hostel reservation changed: tapping opens it. */
  stayOrderId?: string;
  /** A property you own or work at: tapping opens its bed map. */
  deskPropertyId?: string;
  /** A local shop's page. */
  storeId?: string;
  /** A local shop's product, such as back in stock or taken down. */
  storeProductId?: string;
  /** Your local shop order changed: tapping opens it. */
  storeOrderId?: string;
  /** An order at a local shop you own or work at: tapping opens it on the shop desk. */
  deskStoreOrderId?: string;
  /** A freelancer's gig, such as yours being taken down. */
  gigId?: string;
  /** Your freelance order changed: tapping opens it. */
  gigOrderId?: string;
  /** An order you are doing as a freelancer: tapping opens it on your desk. */
  deskGigOrderId?: string;
  /** Your freelancing was put on hold or is back: tapping opens the Freelancing home. */
  freelance?: boolean;
  /** A withdrawal of a freelancer with no other business arrived or came back: tapping opens Payments in Freelancing. */
  freelancePayments?: boolean;
  /** A salon's or clinic's page. */
  apptPlace?: { module: ApptModule; id: string };
  /** Your salon or clinic appointment changed: tapping opens it. */
  apptOrder?: { module: ApptModule; id: string };
  /** A salon or clinic you own or work at: tapping opens its board. */
  deskApptPlace?: { module: ApptModule; id: string };
  /** A function hall venue's page. */
  hallVenueId?: string;
  /** Your hall booking changed: tapping opens it. */
  hallOrderId?: string;
  /** A venue you own or work at: tapping opens its month calendar. */
  deskHallVenueId?: string;
  /** A gym's page. */
  gymId?: string;
  /** Your gym membership changed or is ending: tapping opens it. */
  gymOrderId?: string;
  /** A gym you own or work at: tapping opens its desk. */
  deskGymId?: string;
  /** A grocery store's page. */
  groceryStoreId?: string;
  /** A grocery product, such as back in stock or taken down. */
  groceryProductId?: string;
  /** Your grocery order changed: tapping opens it. */
  groceryOrderId?: string;
  /** An order at a grocery store you own or work at: tapping opens it on the grocery desk. */
  deskGroceryOrderId?: string;
  /** An institution verified or turned down, you checked as its representative, or your join request answered: its page. */
  institutionId?: string;
  /** A student asked to join an institution you represent: tapping opens its join requests. */
  institutionRequestsId?: string;
  /** A club approved for you, or one you were made head of: tapping opens that community. */
  communityId?: string;
  /** A club proposed in a college community you represent, or your proposal turned down: its club proposals. */
  clubProposalsId?: string;
  /** A student applied to be a campus ambassador of an institution you represent: its ambassadors. */
  institutionAmbassadorsId?: string;
  /** Ruxstar sent the welcome kit of an institution you represent (its id). */
  welcomeKitId?: string;
  /** Your GST invoice for something you paid for. */
  invoiceId?: string;
  /** A college gave you a certificate: opens My certificates. */
  certificateId?: string;
}
