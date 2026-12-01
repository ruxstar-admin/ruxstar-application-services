import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ListRow } from '@/components/ui/ListRow';
import { ReportSheet } from '@/features/moderation/components/ReportSheet';
import { useFeedStore } from '@/features/social/stores/feed-store';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { SocialService } from '@/services/social-service';
import type { Post } from '@/types/social';

/**
 * The "…" menu for a post and everything it can lead to: edit, delete (confirmed), report.
 * `canRemove` lets a community's admins delete other people's posts there too.
 * Returns `openMenu` for the card and `sheets` to render once on the screen.
 */
export function usePostMenu({ onRemoved, canRemove }: { onRemoved: (post: Post) => void; canRemove?: (post: Post) => boolean }) {
  const router = useRouter();
  const token = useAuthToken();
  const removePost = useFeedStore((s) => s.removePost);

  const [target, setTarget] = useState<Post | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  // Stable, so memoised post cards do not re-render when the screen does.
  const openMenu = useCallback((post: Post) => {
    setTarget(post);
    setMenuOpen(true);
  }, []);

  const chooseFromMenu = (next: () => void) => {
    setMenuOpen(false);
    next();
  };

  const confirmDelete = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await SocialService.deletePost(token, target.id);
      Feedback.success();
      onRemoved(target);
      removePost(target.id);
      setDeleting(false);
    } catch {
      Feedback.error();
    } finally {
      setBusy(false);
    }
  };

  const sheets = (
    <>
      <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)}>
        {target?.mine ? (
          <>
            <ListRow
              icon="create-outline"
              title="Edit post"
              onPress={() =>
                chooseFromMenu(() => router.push({ pathname: '/(customer)/create-post', params: { id: target.id, text: target.text } }))
              }
            />
            <ListRow icon="trash-outline" title="Delete post" destructive onPress={() => chooseFromMenu(() => setDeleting(true))} />
          </>
        ) : (
          <>
            {target && canRemove?.(target) ? (
              <ListRow icon="trash-outline" title="Remove post" destructive onPress={() => chooseFromMenu(() => setDeleting(true))} />
            ) : null}
            <ListRow icon="flag-outline" title="Report post" onPress={() => chooseFromMenu(() => setReporting(true))} />
          </>
        )}
      </BottomSheet>

      <ReportSheet
        visible={reporting}
        onClose={() => setReporting(false)}
        title="Report post"
        subject={target?.author.name ?? ''}
        onReport={(reason) => (target ? SocialService.reportPost(token, target.id, reason) : Promise.resolve())}
      />

      <ConfirmSheet
        visible={deleting}
        title={target?.mine ? 'Delete this post?' : 'Remove this post?'}
        message={target?.mine ? 'It will be removed for everyone. This cannot be undone.' : 'It will be removed from the community for everyone. This cannot be undone.'}
        confirmLabel={target?.mine ? 'Delete' : 'Remove'}
        loading={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(false)}
      />
    </>
  );

  return { openMenu, sheets };
}
