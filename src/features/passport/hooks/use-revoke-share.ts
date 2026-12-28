import { useState } from 'react';
import { errorText } from '@/features/events/lib/messages';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { PassportShareService } from '@/services/passport-share-service';
import type { PassportShare } from '@/types/passport';
import { shareTitle } from '../lib/share';

/** Asks, then stops a share. Spread `sheet` into a `ConfirmSheet`. */
export function useRevokeShare(onDone: (after: PassportShare) => void) {
  const token = useAuthToken();
  const [share, setShare] = useState<PassportShare | null>(null);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const revoke = async () => {
    if (!share) return;
    setLoading(true);
    setFailure(null);
    try {
      const after = await withActionKey('passport-share-revoke', share.id, (idempotencyKey) => PassportShareService.revoke(token, share.id, { idempotencyKey }));
      Feedback.success();
      setShare(null);
      onDone(after);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  return {
    ask: (next: PassportShare) => {
      setFailure(null);
      setShare(next);
    },
    sheet: {
      visible: share !== null,
      title: share ? `Revoke “${shareTitle(share)}”?` : 'Revoke this share?',
      message: failure ?? 'Its link and QR code stop working now, for everyone. Files someone already downloaded stay with them. This can’t be undone.',
      confirmLabel: 'Revoke access',
      loading,
      onConfirm: () => void revoke(),
      onCancel: () => setShare(null),
    },
  };
}
