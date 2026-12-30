import { visitorId } from '@/lib/device';
import { SocialService } from '@/services/social-service';

/** Counts that business posts were seen, or that their item or shop was opened from them. A missed count never shows. */
export function countPosts(token: string, what: 'view' | 'product' | 'shop', posts: string[]) {
  if (!posts.length) return;
  visitorId()
    .then((device) => SocialService.seen(token, device, what, posts.slice(0, 20)))
    .catch(() => undefined);
}

const counted = new Set<string>();

/** Someone else's business posts on screen, each counted once while the app is open. */
export function countSeen(token: string, posts: { id: string; business: unknown; mine: boolean }[]) {
  const fresh = posts.filter((p) => p.business && !p.mine && !counted.has(p.id)).map((p) => p.id);
  fresh.forEach((id) => counted.add(id));
  countPosts(token, 'view', fresh);
}
