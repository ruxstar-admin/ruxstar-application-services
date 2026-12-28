import { useState } from 'react';
import { errorText } from '@/features/events/lib/messages';
import { Feedback } from '@/lib/haptics';
import { shareBytes } from '@/lib/share-file';

/** Reads a private file with the user's sign-in and hands it to the share sheet, one at a time. */
export function useOpenFile() {
  const [opening, setOpening] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const open = async (load: () => Promise<Uint8Array<ArrayBuffer>>, file: { name: string; contentType: string }) => {
    if (opening) return;
    setOpening(true);
    setFailure(null);
    try {
      const opened = await shareBytes(await load(), { folder: 'passport', name: file.name, mimeType: file.contentType });
      if (!opened) setFailure('This device can’t open files from the app.');
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setOpening(false);
    }
  };

  return { open, opening, failure };
}
