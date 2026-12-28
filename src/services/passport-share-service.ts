import { apiGet, apiGetBytes, apiGetPage, apiPost, type WriteOptions } from '@/lib/api-client';
import { FILE_TIMEOUT_MS } from '@/lib/private-file';
import type { CreatedShare, PassportShare, PassportShareCreate, ShareAccess, SharedPassportView } from '@/types/passport';

const SHARES = '/v1/social/me/passport/shares';
const mine = (id: string) => `${SHARES}/${encodeURIComponent(id)}`;
const viewer = (shareToken: string) => `/v1/social/passport/share/${encodeURIComponent(shareToken)}`;

/** Temporary links to parts of your passport, who opened them, and opening someone else's. */
export const PassportShareService = {
  /** The only time its link comes back: the API keeps no copy. */
  create: (token: string, body: PassportShareCreate, options: WriteOptions) => apiPost<CreatedShare>(SHARES, { ...body }, token, options),
  /** Newest first, ended ones included. */
  list: (token: string, cursor?: string) => apiGetPage<PassportShare>(SHARES, token, { cursor }),
  one: (token: string, id: string) => apiGet<PassportShare>(mine(id), token),
  /** Its link and QR code stop working at once. */
  revoke: (token: string, id: string, options: WriteOptions) => apiPost<PassportShare>(`${mine(id)}/revoke`, {}, token, options),
  /** Who opened one share, or all of them without `shareId`, newest first. */
  history: (token: string, shareId?: string, cursor?: string) =>
    apiGetPage<ShareAccess>(shareId ? `${mine(shareId)}/logs` : '/v1/social/me/passport/access-logs', token, { cursor }),

  /** Someone's share, by the token in its link. Each call counts as a view its owner sees. */
  open: (token: string, shareToken: string) => apiGet<SharedPassportView>(viewer(shareToken), token),
  /** A file in it, logged for its owner. FORBIDDEN with `download` on a view-only share. */
  file: (token: string, shareToken: string, item: { type: 'entries' | 'records'; id: string }, download: boolean) =>
    apiGetBytes(`${viewer(shareToken)}/${item.type}/${encodeURIComponent(item.id)}/file${download ? '?download=1' : ''}`, token, { timeoutMs: FILE_TIMEOUT_MS }),
};
