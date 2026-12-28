import type { PassportOverview } from '@/types/passport';
import { deviceText, emptyShare, isLive, shareables, shareBody, shareLine, shareTitle, shareTokenOf } from '../share';

const NOW = Date.parse('2026-12-24T06:30:00Z');
const TOKEN = 'aB3_-aB3_-aB3_-aB3_-';
const picked = { ...emptyShare, entryIds: ['e1'] };

describe('passport shares', () => {
  it('reads the token from a link or on its own', () => {
    expect(shareTokenOf(`https://ruxstar.com/passport/share/${TOKEN}?x=1`)).toBe(TOKEN);
    expect(shareTokenOf(` ${TOKEN} `)).toBe(TOKEN);
    expect(shareTokenOf('https://ruxstar.com/certificates/verify/RUX-1')).toBeNull();
    expect(shareTokenOf('short')).toBeNull();
  });

  it('is view only, for a day, starting now, unless changed', () => {
    expect(shareBody(picked, NOW)).toEqual({ body: { entryIds: ['e1'], recordIds: [], endsAt: '2026-12-25T06:30:00.000Z', allowDownload: false }, problem: null });
  });

  it('says what is missing', () => {
    expect(shareBody(emptyShare, NOW).problem).toMatch(/at least one/);
    expect(shareBody({ ...picked, entryIds: Array.from({ length: 51 }, (_, i) => `${i}`) }, NOW).problem).toMatch(/50/);
    expect(shareBody({ ...picked, later: true }, NOW).problem).toMatch(/starts/);
    expect(shareBody({ ...picked, later: true, start: { day: '2026-12-01', time: '10:00' } }, NOW).problem).toMatch(/later than now/);
    expect(shareBody({ ...picked, length: 'custom' }, NOW).problem).toMatch(/ends/);
    expect(shareBody({ ...picked, length: 'custom', end: { day: '2027-06-01', time: '10:00' } }, NOW).problem).toMatch(/90 days/);
  });

  it('counts the length from a later start', () => {
    const { body } = shareBody({ ...picked, later: true, start: { day: '2026-12-26', time: '10:00' }, length: '1' }, NOW);
    expect(Date.parse(body!.endsAt) - Date.parse(body!.startsAt!)).toBe(3_600_000);
  });

  it('offers valid records before entries, never revoked ones', () => {
    const record = (id: string, status: string) => ({ id, status, title: id, kind: 'marksheet', college: { name: 'GDC' }, pdf: { name: 'a' } });
    const passport = {
      verifiedRecords: [record('r1', 'valid'), record('r2', 'revoked')],
      sections: { education: [{ id: 'e1', section: 'education', title: 'BSc', organization: null, attachment: null }], career: [], skills: [], achievements: [], projects: [], portfolio: [] },
    } as unknown as PassportOverview;
    expect(shareables(passport).map((s) => [s.id, s.hasFile])).toEqual([
      ['r1', true],
      ['e1', false],
    ]);
  });

  it('describes a share and who opened it', () => {
    const share = { label: null, entryIds: ['a'], recordIds: ['b'], allowDownload: false, viewCount: 1 };
    expect(shareTitle(share)).toBe('Passport share, 2 items');
    expect(shareLine(share)).toBe('2 items · View only · 1 view');
    expect(isLive({ status: 'scheduled' })).toBe(true);
    expect(isLive({ status: 'expired' })).toBe(false);
    expect(deviceText('okhttp/4.12')).toBe('Android');
    expect(deviceText(null)).toBeNull();
  });
});
