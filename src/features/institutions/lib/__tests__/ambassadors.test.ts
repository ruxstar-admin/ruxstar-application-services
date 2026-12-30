import { ambassadorPlace, ambassadorTitle, backedByMe, backedLine, openPositions, termProblem, yearFromNow } from '../ambassadors';

const person = (id: string, name: string) => ({ id, name, username: null, avatarUrl: null });
const backing = (id: string, name: string) => ({ user: person(id, name), at: '2026-12-20T10:00:00.000Z' });

describe('campus ambassadors', () => {
  it('names a position at a college', () => {
    expect(ambassadorTitle('event_lead', 'GDC Warangal')).toBe('Event lead at GDC Warangal');
  });

  it('offers the positions no one holds, in order', () => {
    expect(openPositions([{ position: 'content_creator' }, { position: 'campus_lead' }])).toEqual(['community_lead', 'business_lead', 'event_lead']);
    expect(openPositions([])).toHaveLength(5);
  });

  it('lets a student apply with nothing open or held', () => {
    expect(ambassadorPlace([])).toEqual({ open: null, holding: null, canApply: true });
    expect(ambassadorPlace([{ status: 'rejected' }, { status: 'withdrawn' }]).canApply).toBe(true);
    expect(ambassadorPlace([{ status: 'applied' }]).canApply).toBe(false);
    expect(ambassadorPlace([{ status: 'ended' }, { status: 'approved' }]).holding).toEqual({ status: 'approved' });
  });

  it('keeps a term between tomorrow and three years, in India', () => {
    const now = Date.parse('2026-12-30T20:00:00.000Z'); // 31 Dec in India
    expect(termProblem('2026-12-31', now)).toBe('Use a date from tomorrow.');
    expect(termProblem('2027-01-01', now)).toBeNull();
    expect(termProblem('2027-02-30', now)).toBe('Use a date from tomorrow.');
    expect(termProblem('2030-01-15', now)).toBe('Use a date within three years.');
    expect(yearFromNow(now)).toBe('2027-12-31');
  });

  it('says who backed an application, with you as you', () => {
    expect(backedLine([])).toBeNull();
    expect(backedLine([backing('r1', 'Principal Rao')])).toBe('Backed by Principal Rao');
    expect(backedLine([backing('r1', 'Principal Rao'), backing('r2', 'Dean'), backing('r3', 'HOD')], 'r1')).toBe('Backed by you and 2 more');
    expect(backedByMe({ endorsements: [backing('r2', 'Dean')] }, 'r2')).toBe(true);
    expect(backedByMe({ endorsements: [backing('r2', 'Dean')] }, null)).toBe(false);
  });
});
