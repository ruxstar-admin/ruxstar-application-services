import { WEBSITE_URL } from '@/constants/config';

/** Someone's public profile on the website: what Share profile sends and the profile QR code opens. */
export const profileLink = (username: string) => `${WEBSITE_URL}/u/${encodeURIComponent(username)}`;
