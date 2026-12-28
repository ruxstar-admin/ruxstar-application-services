import { accessText, checkRosterRow, correctionText, courseEndProblem, emptyJoin, endOfDay, endText, enrolmentBadge, joinBody, joinErrors, resubmitBody, rosterDraftOf, rosterNotice } from '../enrolment';

const NOW = Date.parse('2026-12-23T20:00:00Z');

describe('college enrolment', () => {
  it('asks to join with only what was filled in', () => {
    expect(joinBody({ ...emptyJoin, rollNo: ' 21A91 ', year: '2' })).toEqual({ rollNo: '21A91', year: 2, consentScope: ['profile', 'academic_records'] });
    expect(joinBody({ ...emptyJoin, accessUntil: '2027-01-31' }).consentExpiresAt).toBe('2027-01-31T18:29:59.000Z');
    expect(endOfDay('2027-01-31')).toBe('2027-01-31T18:29:59.000Z');
  });

  it('clears what was emptied when a request is sent again', () => {
    expect(resubmitBody(emptyJoin)).toMatchObject({ rollNo: null, year: null, consentExpiresAt: null });
  });

  it('checks a request', () => {
    expect(joinErrors(emptyJoin, NOW)).toEqual({});
    const bad = { ...emptyJoin, year: '11', enrollmentStart: '2026-08-01', enrollmentEnd: '2026-07-01', scope: [], accessUntil: '2026-12-23' };
    expect(Object.keys(joinErrors(bad, NOW)).sort()).toEqual(['accessUntil', 'enrollmentEnd', 'scope', 'year']);
  });

  it('calls graduates alumni and everyone else who left a former student', () => {
    expect(enrolmentBadge({ status: 'ended', departureKind: 'alumni' }).label).toBe('Alumni');
    expect(enrolmentBadge({ status: 'ended', departureKind: 'former' }).label).toBe('Former student');
    expect(enrolmentBadge({ status: 'requested', departureKind: null }).label).toBe('Pending');
    expect(endText({ endAt: '2026-12-22T06:30:00.000Z', endReason: 'graduated' })).toBe('Graduated on 22 Dec 2026');
    expect(endText({ endAt: null, endReason: null })).toBeNull();
  });

  it('says there is no access before approval, after withdrawal or at the end', () => {
    const active = { status: 'active' as const, accessActive: true, consentScope: ['profile' as const], consentExpiresAt: null, consentWithdrawnAt: null, endAt: null };
    expect(accessText(active)).toBe('Profile, while linked.');
    expect(accessText({ ...active, status: 'requested' })).toMatch(/^No access/);
    expect(accessText({ ...active, accessActive: false, consentWithdrawnAt: '2026-12-22T06:30:00.000Z' })).toBe('Access was withdrawn on 22 Dec 2026.');
    expect(accessText({ ...active, status: 'ended', accessActive: false, endAt: '2026-12-22T06:30:00.000Z' })).toBe('Access ended on 22 Dec 2026.');
  });

  it('says what the college asked to fix', () => {
    expect(correctionText({ correctionFields: ['rollNo'], reason: 'Not on our list' })).toContain('Fix Roll number');
  });

  it('compares with the roster only when there is one', () => {
    const match = { status: 'match' as const, reason: null, mismatchedFields: [], studentName: 'Asha', courseEndDate: '2027-05-31' };
    const notice = (over: object) => rosterNotice({ ...match, ...over } as never);
    expect(notice({ status: 'no_roster' })).toBeNull();
    expect(notice({})).toEqual({ tone: 'success', text: 'Matches your roster: Asha, course ends 31 May 2027.' });
    expect(notice({ status: 'ambiguous' })?.tone).toBe('error');
  });

  it('needs a roll number, course and batch on a roster row', () => {
    expect(Object.keys(checkRosterRow(rosterDraftOf()).errors)).toEqual(['rollNo', 'course', 'batch']);
    expect(checkRosterRow({ ...rosterDraftOf(), rollNo: ' 1 ', course: 'BSc', batch: '2026' })).toEqual({
      row: { rollNo: '1', course: 'BSc', batch: '2026', studentName: null, courseEndDate: null, status: 'active' },
      errors: {},
    });
  });

  it('only moves a course end later', () => {
    expect(courseEndProblem('2026-12-23', null, NOW)).toBeDefined();
    expect(courseEndProblem('2026-12-24', null, NOW)).toBeNull();
    expect(courseEndProblem('2027-05-31', '2027-05-31T18:29:59.000Z', NOW)).toMatch(/after/);
    expect(courseEndProblem('2027-06-01', '2027-05-31T18:29:59.000Z', NOW)).toBeNull();
  });
});
