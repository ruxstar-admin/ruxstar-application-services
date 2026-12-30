import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { ListRow } from '@/components/ui/ListRow';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ReportSheet } from '@/features/moderation/components/ReportSheet';
import { errorText } from '@/features/events/lib/messages';
import { useFeedStore } from '@/features/social/stores/feed-store';
import { useAuthToken } from '@/hooks/use-auth-token';
import { Feedback } from '@/lib/haptics';
import { SocialService } from '@/services/social-service';
import type { Post } from '@/types/social';

/**
 * The "…" menu for a post and everything it can lead to: edit, delete (confirmed), report.
 * `canRemove` lets a community's admins delete other people's posts there too, and `canAnnounce` pin any post there
 * as an announcement or take it off.
 * Returns `openMenu` for the card and `sheets` to render once on the screen.
 */
export function usePostMenu({
  onRemoved,
  canRemove,
  canAnnounce,
  canDismiss,
}: {
  onRemoved: (post: Post) => void;
  canRemove?: (post: Post) => boolean;
  canAnnounce?: (post: Post) => boolean;
  /** In the feed: "Not interested" takes a post out of it. */
  canDismiss?: boolean;
}) {
  const router = useRouter();
  const token = useAuthToken();
  const removePost = useFeedStore((s) => s.removePost);
  const editPost = useFeedStore((s) => s.editPost);
  const [failure, setFailure] = useState<string | null>(null);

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

  const announce = async (post: Post) => {
    setFailure(null);
    try {
      const saved = await SocialService.setAnnouncement(token, post.id, !post.announcement);
      editPost(saved.id, { announcement: saved.announcement });
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    }
  };

  const dismiss = async (post: Post) => {
    setFailure(null);
    try {
      await SocialService.notInterested(token, post.id);
      Feedback.success();
      onRemoved(post);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    }
  };

  const sheets = (
    <>
      <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)}>
        {target && canAnnounce?.(target) ? (
          <ListRow
            icon="megaphone-outline"
            title={target.announcement ? 'Take off announcements' : 'Make it an announcement'}
            subtitle={target.announcement ? 'It stays a post here' : 'Pins it under Announcements and tells its members'}
            onPress={() => chooseFromMenu(() => void announce(target))}
          />
        ) : null}
        {target?.mine ? (
          <>
            <ListRow
              icon="create-outline"
              title="Edit post"
              onPress={() =>
                chooseFromMenu(() =>
                  router.push({
                    pathname: '/(customer)/create-post',
                    params: { id: target.id, text: target.text, ...(target.communityId ? { visibility: target.visibility } : {}) },
                  }),
                )
              }
            />
            <ListRow icon="trash-outline" title="Delete post" destructive onPress={() => chooseFromMenu(() => setDeleting(true))} />
          </>
        ) : (
          <>
            {target && canRemove?.(target) ? (
              <ListRow icon="trash-outline" title="Remove post" destructive onPress={() => chooseFromMenu(() => setDeleting(true))} />
            ) : null}
            {target && canDismiss ? (
              <ListRow icon="eye-off-outline" title="Not interested" subtitle="You’ll see less like this" onPress={() => chooseFromMenu(() => void dismiss(target))} />
            ) : null}
            <ListRow icon="flag-outline" title="Report post" onPress={() => chooseFromMenu(() => setReporting(true))} />
          </>
        )}
      </BottomSheet>

      <BottomSheet visible={failure !== null} onClose={() => setFailure(null)} title="That did not work">
        <ErrorBanner message={failure ?? ''} />
        <PrimaryButton label="OK" variant="outline" onPress={() => setFailure(null)} />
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
