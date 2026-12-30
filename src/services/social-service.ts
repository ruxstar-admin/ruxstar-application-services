import { notificationLink, type NotificationScreen } from '@/features/social/lib/notification-target';
import { apiDelete, apiGet, apiGetPage, apiPatch, apiPost, apiPostBytes, apiPut } from '@/lib/api-client';
import type {
  AlertKind,
  AlertPreferences,
  AppNotification,
  Author,
  Comment,
  FeedTab,
  Interests,
  Page,
  Person,
  Post,
  PostBusiness,
  Offer,
  OfferAction,
  PostEvent,
  PostOffer,
  PostStats,
  PostKind,
  PostPhoto,
  PostVisibility,
  Relation,
  UserReportReason,
} from '@/types/social';
import type { ReportReason } from '@/types/profile';

export interface ApiAuthor {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  vendor: boolean;
  verified: boolean;
}

export interface ApiPost {
  id: string;
  author: ApiAuthor;
  kind: PostKind;
  business: PostBusiness | null;
  text: string;
  media: PostPhoto[];
  counts: { likes: number; comments: number };
  createdAt: string;
  editedAt: string | null;
  likedByMe: boolean;
  savedByMe: boolean;
  mine: boolean;
  communityId: string | null;
  community?: { id: string; name: string } | null;
  event?: PostEvent | null;
  offer?: PostOffer | null;
  visibility: PostVisibility;
  announcement: boolean;
}

interface ApiComment {
  id: string;
  author: ApiAuthor;
  text: string;
  createdAt: string;
  editedAt: string | null;
  mine: boolean;
}

interface ApiNotification {
  design?: AppNotification['design'];
  id: string;
  kind: 'social' | 'account';
  type: string;
  title: string;
  body: string;
  link: { screen: NotificationScreen; id: string };
  read: boolean;
  createdAt: string;
}

type Done = { done: true };
/** A report's reference, to quote to support. */
type Reported = Done & { reference?: string };

export const toAuthor = (a: ApiAuthor): Author => ({
  id: a.id,
  name: a.name,
  username: a.username,
  avatarUrl: a.avatarUrl ?? undefined,
  isVendor: a.vendor,
  verified: a.verified,
});

export const toPost = ({ author, media, counts, ...rest }: ApiPost): Post => ({
  ...rest,
  author: toAuthor(author),
  photos: media,
  likes: counts.likes,
  comments: counts.comments,
});

const toComment = ({ author, ...rest }: ApiComment): Comment => ({ ...rest, author: toAuthor(author) });

const toNotification = (n: ApiNotification): AppNotification => ({
  id: n.id,
  kind: n.kind,
  type: n.type,
  title: n.title,
  body: n.body,
  createdAt: n.createdAt,
  read: n.read,
  design: n.design,
  ...notificationLink(n.link.screen, n.link.id),
});

interface ApiPerson extends ApiAuthor {
  followedByMe: boolean;
  me: boolean;
}

const toPerson = ({ followedByMe, me, ...author }: ApiPerson): Person => ({ ...toAuthor(author), followedByMe, me });

const mapPage = async <A, B>(page: Promise<Page<A>>, map: (a: A) => B): Promise<Page<B>> => {
  const { items, nextCursor } = await page;
  return { items: items.map(map), nextCursor };
};

const path = (id: string) => `/v1/social/posts/${encodeURIComponent(id)}`;
const user = (ref: string) => `/v1/social/users/${encodeURIComponent(ref)}`;

/** Posts, comments, people and notifications are `/v1/social` and `/v1/notifications`. Search outside People is still mocked. */
export const SocialService = {
  /** For you ranks the week's posts by likes and comments; Following is people you follow, newest first. */
  feed: (token: string, tab: FeedTab, cursor?: string) => mapPage(apiGetPage<ApiPost>('/v1/social/feed', token, { tab, cursor }), toPost),
  /** Someone's posts on one profile tab. `ref` is a username or a user id. */
  userPosts: (token: string, ref: string, kind: PostKind, cursor?: string, business?: string) =>
    mapPage(apiGetPage<ApiPost>(`/v1/social/users/${encodeURIComponent(ref)}/posts`, token, { kind, cursor, business }), toPost),
  /** Someone's businesses that are open to customers. */
  businessesOf: async (token: string, ref: string) => (await apiGet<{ items: PostBusiness[] }>(`/v1/social/users/${encodeURIComponent(ref)}/businesses`, token)).items,
  /** What a business sells now, up to 60, the newest first. */
  offers: async (token: string, businessId: string, q?: string) =>
    (await apiGet<{ items: Offer[] }>(`/v1/social/businesses/${encodeURIComponent(businessId)}/offers${q ? `?q=${encodeURIComponent(q)}` : ''}`, token)).items,
  /** What one of your business posts led to. */
  stats: (token: string, id: string) => apiGet<PostStats>(`${path(id)}/stats`, token),
  /** Counts that business posts were seen, or that their item or shop was opened from them. */
  seen: (token: string, device: string, what: 'view' | 'product' | 'shop', posts: string[]) => apiPost<Done>('/v1/social/posts/seen', { device, what, posts }, token),
  saved: (token: string, cursor?: string) => mapPage(apiGetPage<ApiPost>('/v1/social/saved', token, { cursor }), toPost),
  getPost: async (token: string, id: string) => toPost(await apiGet<ApiPost>(path(id), token)),

  /** A JPEG the app has already shrunk. Returns the id to pass to `createPost`. */
  uploadPhoto: (token: string, jpeg: Uint8Array<ArrayBuffer>) =>
    apiPostBytes<PostPhoto & { id: string }>('/v1/social/media', { data: jpeg, type: 'image/jpeg' }, token),
  /**
   * `businessId` says which business a business post is for; needed when the vendor has more than one.
   * `communityId` posts into a community, where only its admins and granted posters may post; it shows there and in its members' feeds. In one,
   * `visibility: members` keeps it for its members, and its admins can post it as an `announcement`, which tells its members.
   */
  createPost: async (
    token: string,
    post: { text: string; mediaIds: string[]; kind: PostKind; businessId?: string; communityId?: string; visibility?: PostVisibility; announcement?: boolean; eventId?: string; tag?: { id: string; action: OfferAction } },
  ) => toPost(await apiPost<ApiPost>('/v1/social/posts', post, token)),
  /** `visibility` only for a community post. */
  updatePost: async (token: string, id: string, text: string, visibility?: PostVisibility) =>
    toPost(await apiPatch<ApiPost>(path(id), { text, ...(visibility ? { visibility } : {}) }, token)),
  /** Its community's admins pin a post as an announcement (its members are told once) or take it off. */
  setAnnouncement: async (token: string, id: string, on: boolean) =>
    toPost(await (on ? apiPut<ApiPost>(`${path(id)}/announcement`, token) : apiDelete<ApiPost>(`${path(id)}/announcement`, token))),
  deletePost: (token: string, id: string) => apiDelete<Done>(path(id), token),

  like: (token: string, id: string, liked: boolean) => {
    type LikeState = { likes: number; likedByMe: boolean };
    return liked ? apiPut<LikeState>(`${path(id)}/like`, token) : apiDelete<LikeState>(`${path(id)}/like`, token);
  },
  save: (token: string, id: string, saved: boolean) => {
    type SaveState = { savedByMe: boolean };
    return saved ? apiPut<SaveState>(`${path(id)}/save`, token) : apiDelete<SaveState>(`${path(id)}/save`, token);
  },
  /** It leaves your feed and you see less from its author. Nobody is told. */
  notInterested: (token: string, id: string) => apiPut<{ notInterested: boolean }>(`${path(id)}/not-interested`, token),
  /** What someone picked to see more of, and what can be picked. */
  interests: (token: string) => apiGet<Interests>('/v1/social/interests', token),
  setInterests: (token: string, picked: string[]) => apiPut<Interests>('/v1/social/interests', token, { picked }),
  reportPost: (token: string, id: string, reason: ReportReason) => apiPost<Reported>(`${path(id)}/report`, { reason }, token),

  comments: (token: string, id: string, cursor?: string) => mapPage(apiGetPage<ApiComment>(`${path(id)}/comments`, token, { cursor }), toComment),
  addComment: async (token: string, id: string, text: string) => toComment(await apiPost<ApiComment>(`${path(id)}/comments`, { text }, token)),
  updateComment: async (token: string, id: string, text: string) =>
    toComment(await apiPatch<ApiComment>(`/v1/social/comments/${encodeURIComponent(id)}`, { text }, token)),
  deleteComment: (token: string, id: string) => apiDelete<Done>(`/v1/social/comments/${encodeURIComponent(id)}`, token),

  /** `ref` is a username or a user id. */
  relation: (token: string, ref: string) => apiGet<Relation>(`${user(ref)}/relation`, token),
  follow: (token: string, id: string, on: boolean) => (on ? apiPut<Relation>(`${user(id)}/follow`, token) : apiDelete<Relation>(`${user(id)}/follow`, token)),
  followers: (token: string, ref: string, cursor?: string) => mapPage(apiGetPage<ApiPerson>(`${user(ref)}/followers`, token, { cursor }), toPerson),
  following: (token: string, ref: string, cursor?: string) => mapPage(apiGetPage<ApiPerson>(`${user(ref)}/following`, token, { cursor }), toPerson),
  /** Both of you stop seeing each other, and follows both ways end. They aren't told. */
  block: (token: string, id: string, on: boolean) => (on ? apiPut<Relation>(`${user(id)}/block`, token) : apiDelete<Relation>(`${user(id)}/block`, token)),
  blocked: (token: string, cursor?: string) => mapPage(apiGetPage<ApiPerson>('/v1/social/blocks', token, { cursor }), toPerson),
  reportUser: (token: string, id: string, reason: UserReportReason) => apiPost<Reported>(`${user(id)}/report`, { reason }, token),

  /** Which phone alerts someone gets. Everything still shows under Notifications. */
  alertPreferences: (token: string) => apiGet<AlertPreferences>('/v1/notifications/preferences', token),
  setAlert: (token: string, kind: AlertKind, on: boolean) => apiPatch<AlertPreferences>('/v1/notifications/preferences', { [kind]: on }, token),

  notifications: (token: string, cursor?: string) =>
    mapPage(apiGetPage<ApiNotification>('/v1/notifications', token, { cursor }), toNotification),
  unreadCount: (token: string) => apiGet<{ count: number }>('/v1/notifications/unread-count', token),
  /** One notification, or all of them without an id. */
  markRead: (token: string, id?: string) => apiPost<Done>('/v1/notifications/read', { id }, token),
};
