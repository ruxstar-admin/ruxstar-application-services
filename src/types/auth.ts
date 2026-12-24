import type { RoleFlags } from '@/constants/roles';
import type { CertificateCard } from '@/types/certificate';
import type { Gender, ProfileAmbassador } from '@/types/profile';

/** The API's `User` (GET /v1/account/me). */
export interface AuthUser {
  id: string;
  /** E.164, for example +919876543210. */
  phone: string;
  name: string;
  username: string;
  email: string | null;
  /** False until the emailed code is entered. Only a verified email is unique to one account. */
  emailVerified: boolean;
  /** 512 x 512 WebP. Null until a photo is added. */
  avatarUrl: string | null;
  bio: string | null;
  /** YYYY-MM-DD. */
  dob: string | null;
  gender: Gender | null;
  city: string | null;
  roles: RoleFlags;
  /** none, pending, approved or rejected. Details at GET /v1/kyc. */
  kyc: { base: string; vendor: string };
  /** Issued when identity is approved. The full card is at GET /v1/kyc/card. */
  card: { id: string } | null;
  /** Posts that are up, and likes plus comments they have received. */
  stats: { posts: number; engagements: number; followers: number; following: number };
  /** Activity status: people you chat with see when you were last active. Off, you don't see theirs either. Missing from older APIs. */
  showActivity?: boolean;
  createdAt: string;
  /** Your campus ambassador position. Missing from sign-in answers. */
  ambassador?: ProfileAmbassador | null;
  /** The certificates your public profile shows. Missing from sign-in answers. */
  certificates?: CertificateCard[];
}

export interface AuthTokens {
  accessToken: string;
  /** Seconds. */
  accessTokenExpiresIn: number;
  /** Single use: every refresh returns a new one. */
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

/** Signup, password sign-in and code sign-in all return this. The app always gets `tokens`. */
export interface SignedIn {
  user: AuthUser;
  tokens: AuthTokens;
}

export type OtpPurpose = 'signup' | 'login' | 'reset';

export interface OtpSent {
  /** Masked, for example +91 ••••• •3210. */
  sentTo: string;
  expiresInSeconds: number;
  resendInSeconds: number;
}

export interface Verified {
  /** Pass to signup or password reset. Works once. */
  verificationToken: string;
  expiresInSeconds: number;
}

export interface SignupDetails {
  verificationToken: string;
  name: string;
  password: string;
  username: string;
  dob: string;
  gender: Gender;
  email?: string;
}

export interface UsernameCheckResponse {
  /** null when nothing was checked. */
  available: boolean | null;
  /** Free handles from the name, best first. */
  suggestions: string[];
}
