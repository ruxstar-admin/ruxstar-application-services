import { useRef, useState } from 'react';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { AdminService } from '@/services/admin-service';
import type { ApprovalChange } from '@/types/admin';
import { Note, ReasonSheet, errorText } from './parts';

export const SENT = 'Sent for approval. Nothing changes until a second person approves it.';
export const needsSecondPerson = (err: unknown) => err instanceof ApiError && err.code === 'APPROVAL_NEEDED';

/** For a save that staff can't make alone. `needed` tells such an error apart; `panel` then asks why and sends it on. */
export function useSecondPerson(onSent?: () => void) {
  const token = useAuthToken();
  const [ask, setAsk] = useState<ApprovalChange | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const key = useRef(new IdempotentAttempt());

  const send = async (reason: string) => {
    if (!ask) return;
    setBusy(true);
    setFailure(null);
    try {
      await AdminService.askApproval(token, ask, reason, key.current.keyFor(JSON.stringify([ask, reason])));
      key.current.settle();
      Feedback.success();
      setAsk(null);
      setSent(true);
      onSent?.();
    } catch (err) {
      Feedback.error();
      key.current.settle(err);
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return {
    needed(err: unknown, change: ApprovalChange): boolean {
      if (!needsSecondPerson(err)) return false;
      setSent(false);
      setFailure(null);
      setAsk(change);
      return true;
    },
    panel: (
      <>
        {sent ? <Note>{SENT}</Note> : null}
        <ReasonSheet
          visible={ask !== null}
          title="Ask a second person"
          message="A second person has to approve this before it changes."
          prompt="Why is it needed?"
          placeholder="They will read this before they decide."
          confirmLabel="Send for approval"
          loading={busy}
          failure={failure}
          onConfirm={send}
          onCancel={() => setAsk(null)}
        />
      </>
    ),
  };
}
