import { apiDelete, apiGet, apiGetPage, apiPatch, apiPost, apiPut, type WriteOptions } from '@/lib/api-client';
import { toAuthor, toPost, type ApiAuthor, type ApiPost } from '@/services/social-service';
import type { Community, CommunityMember, CommunityRole } from '@/types/community';
import type { Page } from '@/types/social';

interface ApiMember extends ApiAuthor {
  role: CommunityRole;
  joinedAt: string;
}

type Done = { done: true };

const base = '/v1/social/communities';
const one = (id: string) => `${base}/${encodeURIComponent(id)}`;

const mapPage = async <A, B>(page: Promise<Page<A>>, map: (a: A) => B): Promise<Page<B>> => {
  const { items, nextCursor } = await page;
  return { items: items.map(map), nextCursor };
};

const toMember = ({ role, joinedAt, ...author }: ApiMember): CommunityMember => ({ ...toAuthor(author), role, joinedAt });

/** Public communities under `/v1/social/communities`. Starting, joining and leaving take an idempotency key. */
export const CommunityService = {
  /** Communities whose name starts with `q`, newest first; all of them without `q`. */
  search: (token: string, q: string, cursor?: string) => apiGetPage<Community>(base, token, { q: q.trim() || undefined, cursor }),
  /** The ones you are in, the one you joined last first. */
  mine: (token: string, cursor?: string) => apiGetPage<Community>(`${base}/mine`, token, { cursor }),
  get: (token: string, id: string) => apiGet<Community>(one(id), token),
  create: (token: string, body: { name: string; about?: string }, options: WriteOptions) => apiPost<Community>(base, body, token, options),
  /** Admins only. The address stays as it was made. */
  update: (token: string, id: string, body: { name?: string; about?: string }) => apiPatch<Community>(one(id), body, token),
  join: (token: string, id: string, options: WriteOptions) => apiPost<Community>(`${one(id)}/join`, undefined, token, options),
  /** When you are its last member and its admin, this closes the community. */
  leave: (token: string, id: string, options: WriteOptions) => apiPost<Community>(`${one(id)}/leave`, undefined, token, options),

  posts: (token: string, id: string, cursor?: string) => mapPage(apiGetPage<ApiPost>(`${one(id)}/posts`, token, { cursor }), toPost),
  members: (token: string, id: string, cursor?: string) => mapPage(apiGetPage<ApiMember>(`${one(id)}/members`, token, { cursor }), toMember),
  /** Admins only. A community always keeps one admin. */
  setRole: (token: string, id: string, userId: string, role: CommunityRole) =>
    apiPut<Done>(`${one(id)}/members/${encodeURIComponent(userId)}/role`, token, { role }),
  /** Admins only, for someone else. */
  removeMember: (token: string, id: string, userId: string) => apiDelete<Done>(`${one(id)}/members/${encodeURIComponent(userId)}`, token),
};
