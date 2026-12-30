import type { SignupDraft } from '@/features/vendor/lib/setup';
import { apiDelete, apiGet, apiPut } from '@/lib/api-client';

const PATH = '/v1/vendor/signup-draft';

/** The business you started adding and haven't created yet, kept in your account. */
export const SignupService = {
  get: (token: string) => apiGet<SignupDraft | null>(PATH, token),
  save: (token: string, draft: SignupDraft) => apiPut<SignupDraft | null>(PATH, token, { ...draft }),
  forget: (token: string) => apiDelete<{ done: true }>(PATH, token),
};
