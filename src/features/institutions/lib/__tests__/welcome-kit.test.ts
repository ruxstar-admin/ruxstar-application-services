import { canDecide, kitNotice, noteReady } from '../welcome-kit';

const kit = { status: 'ready' as const, note: null, decidedBy: null, decidedAt: null };
const asha = { id: 'u1', name: 'Asha', username: 'asha', avatarUrl: null };

describe('welcome kit', () => {
  it('lets only verified representatives decide a ready kit', () => {
    expect(canDecide(kit, true)).toBe(true);
    expect(canDecide(kit, false)).toBe(false);
    expect(canDecide({ status: 'changes' }, true)).toBe(false);
    expect(canDecide({ status: 'approved' }, true)).toBe(false);
  });

  it('says where the kit stands', () => {
    expect(kitNotice(kit, true).tone).toBe('warning');
    expect(kitNotice(kit, false).text).toMatch(/verified representatives/);
    expect(kitNotice({ ...kit, status: 'changes', note: 'Use our logo', decidedBy: asha }, true).text).toMatch(/^Asha asked for changes: Use our logo\. Ruxstar/);
    expect(kitNotice({ ...kit, status: 'approved', decidedBy: asha, decidedAt: '2026-12-20T06:00:00Z' }, true)).toEqual({
      tone: 'success',
      text: 'Asha approved it on 20 Dec 2026, and the announcement is up in the college community.',
    });
  });

  it('takes notes of 3 to 500 characters', () => {
    expect(noteReady('  ab ')).toBe(false);
    expect(noteReady('abc')).toBe(true);
    expect(noteReady('x'.repeat(501))).toBe(false);
  });
});
