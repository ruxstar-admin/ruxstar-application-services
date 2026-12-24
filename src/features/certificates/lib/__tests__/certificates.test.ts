import { certificateLine, credentialOf, dayOf, issueBody, issuedOnOk, todayInIndia } from '../certificates';

// 23 Dec 2026, 20:00 UTC: already 24 Dec in India.
const NOW = Date.parse('2026-12-23T20:00:00Z');

describe('certificates', () => {
  it('takes India’s date as today', () => {
    expect(todayInIndia(NOW)).toBe('2026-12-24');
    expect(issuedOnOk('2026-12-24', NOW)).toBe(true);
    expect(issuedOnOk('2026-12-25', NOW)).toBe(false);
  });

  it('takes only real dates', () => {
    expect(issuedOnOk('2026-02-30', NOW)).toBe(false);
    expect(issuedOnOk('24/12/2026', NOW)).toBe(false);
    expect(issuedOnOk('2019-06-01', NOW)).toBe(true);
  });

  it('writes the day and the line', () => {
    expect(dayOf('2026-12-20')).toBe('20 Dec 2026');
    expect(certificateLine({ issuer: { id: 'i', name: 'NSS Unit', logo: null }, college: { id: 'c', name: 'Govt. College' }, issuedOn: '2026-12-20' })).toBe(
      'NSS Unit · Govt. College · 20 Dec 2026',
    );
  });

  it('reads typed credential IDs', () => {
    expect(credentialOf(' rx-7k2m-9qhd-w4tp ')).toBe('RX-7K2M-9QHD-W4TP');
    expect(credentialOf('RX-7K2M')).toBeNull();
  });

  it('builds the body to issue only when it is complete', () => {
    const draft = { issuerId: 'is1', userId: 'u1', title: '  Best volunteer ', description: ' ', issuedOn: '2026-12-20', fileId: null };
    expect(issueBody(draft, NOW)).toEqual({ issuerId: 'is1', userId: 'u1', title: 'Best volunteer', issuedOn: '2026-12-20' });
    expect(issueBody({ ...draft, description: 'For 120 hours', fileId: 'f1' }, NOW)).toEqual({
      issuerId: 'is1',
      userId: 'u1',
      title: 'Best volunteer',
      issuedOn: '2026-12-20',
      description: 'For 120 hours',
      fileId: 'f1',
    });
    expect(issueBody({ ...draft, userId: null }, NOW)).toBeNull();
    expect(issueBody({ ...draft, title: 'ab' }, NOW)).toBeNull();
    expect(issueBody({ ...draft, issuedOn: '2027-01-01' }, NOW)).toBeNull();
  });
});
