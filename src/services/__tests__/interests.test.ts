import { apiPut } from '@/lib/api-client';
import { SocialService } from '@/services/social-service';

jest.mock('@/lib/api-client', () => ({ apiPut: jest.fn(async () => ({})) }));

test('saves the whole list of interests, and marks a post as not interested', async () => {
  await SocialService.setInterests('t', ['gym', 'events']);
  expect(apiPut).toHaveBeenLastCalledWith('/v1/social/interests', 't', { picked: ['gym', 'events'] });
  await SocialService.notInterested('t', 'p1');
  expect(apiPut).toHaveBeenLastCalledWith('/v1/social/posts/p1/not-interested', 't');
});
