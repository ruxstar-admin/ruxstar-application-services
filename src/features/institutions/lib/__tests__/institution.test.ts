import {
  amountText,
  cardLine,
  checkBank,
  checkPage,
  checkProof,
  createBody,
  duplicateCopy,
  duplicateOf,
  entryText,
  monthLabel,
  moduleLabel,
  pageDraftOf,
  patchBody,
  peopleToPick,
  proofDraftOf,
  repAccess,
  repNotice,
  repProofBody,
  sentence,
  signedMoney,
  statusNotice,
  studentLine,
  tidyWebsite,
  turnedDownText,
  waitingRows,
  type PageDraft,
  type ProofDraft,
} from '../institution';
import { ApiError } from '@/lib/api-error';

const page: PageDraft = { name: 'Govt Degree College', type: 'college', city: 'Warangal', address: 'Hanamkonda, Warangal', about: '', website: '', registrationNo: '' };
const proof: ProofDraft = { designation: 'Principal', officialEmail: '', proof: 'Staff ID 4411, call the office' };

describe('institution text', () => {
  it('says its type and city', () => {
    expect(cardLine({ type: 'coaching', city: 'Hyderabad' })).toBe('Coaching institute · Hyderabad');
  });

  it('puts a student’s course, year and roll number on one line, or nothing', () => {
    expect(studentLine({ course: 'B.Tech CSE', year: 2, rollNo: '21A91' })).toBe('B.Tech CSE · Year 2 · Roll 21A91');
    expect(studentLine({ course: null, year: null, rollNo: '7' })).toBe('Roll 7');
    expect(studentLine({ course: null, year: null, rollNo: null })).toBeNull();
  });

  it('names the month and where the student bought', () => {
    expect(monthLabel('2026-12')).toBe('December 2026');
    expect(moduleLabel('gym')).toBe('Gyms and fitness');
    expect(moduleLabel('something_new')).toBe('something_new');
  });

  it('describes shares, refunds and event tickets on a statement', () => {
    const base = { id: 'x', module: 'events', amount: 1250, commission: 12500, percent: 10, purchasedAt: '2026-12-22T06:30:00.000Z', at: '2026-12-22T06:30:00.000Z', event: null };
    expect(entryText({ ...base, kind: 'share' })).toEqual({ title: 'Events', detail: 'Bought 22 Dec 2026 · 10% of ₹125 commission' });
    expect(entryText({ ...base, kind: 'clawback', amount: -1250, commission: -12500 }).title).toBe('Refund · Events');
    const tickets = { ...base, kind: 'tickets' as const, percent: 0, event: { id: 'e1', title: 'Freshers Night', orderNo: 42, community: { id: 'c1', name: 'GDC Warangal' } } };
    expect(entryText(tickets)).toEqual({ title: 'Tickets · Freshers Night', detail: 'GDC Warangal · Booking #42 · 22 Dec 2026' });
  });

  it('signs shares and clawbacks in rupees from paise', () => {
    expect(signedMoney(1250)).toBe('+₹12.50');
    expect(signedMoney(-40000)).toBe('−₹400');
  });
});

describe('what a representative can do', () => {
  const at = (status: 'pending' | 'verified' | 'rejected' | 'suspended', representative: 'pending' | 'verified' | 'rejected' | 'revoked' | null) => ({
    status,
    me: { representative, student: null, studentRejection: null },
  });

  it('lets verified representatives of a verified institution do everything', () => {
    expect(repAccess(at('verified', 'verified'))).toEqual({ any: true, read: true, act: true, edit: true, proof: false });
  });

  it('lets them read but not act while the institution is on hold', () => {
    expect(repAccess(at('suspended', 'verified'))).toMatchObject({ read: true, act: false, edit: true });
  });

  it('lets the person who asked change the page while it waits or after a turn-down, and send their proof', () => {
    expect(repAccess(at('pending', 'pending'))).toMatchObject({ read: false, edit: true, proof: true });
    expect(repAccess(at('rejected', 'pending'))).toMatchObject({ edit: true });
    expect(repAccess(at('verified', 'pending'))).toMatchObject({ edit: false, proof: true });
    expect(repAccess(at('verified', 'rejected'))).toMatchObject({ read: false, proof: true });
  });

  it('gives a removed representative and a stranger nothing', () => {
    expect(repAccess(at('verified', 'revoked'))).toEqual({ any: true, read: false, act: false, edit: false, proof: false });
    expect(repAccess(at('verified', null)).any).toBe(false);
  });

  it('explains a waiting, turned-down or held institution', () => {
    expect(statusNotice({ status: 'verified', reason: null })).toBeNull();
    expect(statusNotice({ status: 'pending', reason: null })?.tone).toBe('warning');
    expect(statusNotice({ status: 'rejected', reason: 'No proof' })?.text).toContain('turned this down: No proof');
    expect(statusNotice({ status: 'suspended', reason: null })?.text).toBe('Ruxstar put this institution on hold.');
  });

  it('gives a representative Ruxstar’s reason, if it has one', () => {
    expect(repNotice('verified')).toBeNull();
    expect(repNotice('pending')?.tone).toBe('warning');
    expect(repNotice('rejected', 'ID card is blurry')?.text).toBe('Ruxstar couldn’t check that you speak for it: ID card is blurry. Send your proof again.');
    expect(repNotice('revoked', null)?.text).toBe('Ruxstar removed you as its representative.');
    expect(repNotice('revoked', 'Left the college.')?.text).toBe('Ruxstar removed you as its representative: Left the college.');
  });
});

describe('what waits in your communities', () => {
  const card = (id: string, status: 'pending' | 'verified' | 'rejected' | 'suspended', communityId: string | null = null) => ({
    id,
    name: `Inst ${id}`,
    type: 'college' as const,
    city: 'Warangal',
    logo: null,
    status,
    communityId,
  });

  it('lists institutions you asked for until verified, checks on you, requests and turn-downs; not ones you run', () => {
    const rows = waitingRows({
      student: null,
      representing: [
        { institution: card('a', 'pending'), status: 'pending' },
        { institution: card('b', 'rejected'), status: 'pending' },
        { institution: card('c', 'verified', 'cc'), status: 'verified' },
        { institution: card('d', 'verified', 'cd'), status: 'pending' },
      ],
      requests: [{ id: 'r1', institution: card('e', 'verified', 'ce'), requestedAt: '2026-12-22T06:30:00.000Z' }],
      turnedDown: [{ id: 't1', institution: card('f', 'verified', 'cf'), reason: null, decidedAt: '2026-12-22T06:30:00.000Z' }],
    });
    expect(rows.map((r) => [r.institution.id, r.badge.label])).toEqual([
      ['a', 'Waiting for Ruxstar'],
      ['b', 'Turned down'],
      ['d', 'Waiting for Ruxstar'],
      ['e', 'Asked'],
      ['f', 'Turned down'],
    ]);
    expect(rows[3]!.note).toBe('You asked to join on 22 Dec 2026');
  });
});

describe('a turned-down student', () => {
  it('ends the reason with one full stop and says they can ask again', () => {
    expect(sentence('Turned down', '  Wrong roll number ')).toBe('Turned down: Wrong roll number.');
    expect(sentence('Turned down', 'Wrong roll number!')).toBe('Turned down: Wrong roll number!');
    expect(sentence('Turned down', '')).toBe('Turned down.');
    expect(turnedDownText(null, '2026-12-22T06:30:00.000Z')).toBe('Its representatives turned down your request on 22 Dec 2026. You can ask again.');
    expect(turnedDownText('Not on our rolls', '2026-12-22T06:30:00.000Z')).toBe(
      'Its representatives turned down your request on 22 Dec 2026: Not on our rolls. You can ask again.',
    );
  });
});

describe('forms', () => {
  it('checks the page against the API’s limits', () => {
    expect(checkPage(page)).toEqual({});
    expect(Object.keys(checkPage({ ...page, name: 'GD', city: '', address: 'x', website: 'not a site' }))).toEqual(['name', 'city', 'address', 'website']);
    expect(checkPage({ ...page, website: 'gdc.ac.in' })).toEqual({});
  });

  it('adds https:// to a website typed without it', () => {
    expect(tidyWebsite(' gdc.ac.in ')).toBe('https://gdc.ac.in');
    expect(tidyWebsite('http://gdc.ac.in')).toBe('http://gdc.ac.in');
    expect(tidyWebsite('  ')).toBe('');
  });

  it('checks the proof, with the email optional', () => {
    expect(checkProof(proof)).toEqual({});
    expect(Object.keys(checkProof({ designation: 'P', officialEmail: 'nope', proof: 'id' }))).toEqual(['designation', 'officialEmail', 'proof']);
  });

  it('leaves blanks out of the request for a page', () => {
    expect(createBody({ ...page, website: 'gdc.ac.in' }, { ...proof, officialEmail: 'p@gdc.ac.in' }, { logoId: 'l1', proofPhotoIds: ['p1'] })).toEqual({
      name: 'Govt Degree College',
      type: 'college',
      city: 'Warangal',
      address: 'Hanamkonda, Warangal',
      website: 'https://gdc.ac.in',
      logoId: 'l1',
      designation: 'Principal',
      officialEmail: 'p@gdc.ac.in',
      proof: 'Staff ID 4411, call the office',
      proofPhotoIds: ['p1'],
    });
    expect(createBody(page, proof, { proofPhotoIds: [] })).not.toHaveProperty('proofPhotoIds');
  });

  it('keeps the photos Ruxstar has unless you replace them, and clears an emptied email', () => {
    const draft = proofDraftOf({ designation: 'Principal', officialEmail: 'p@gdc.ac.in', proof: 'Staff ID 4411' });
    expect(draft).toEqual({ designation: 'Principal', officialEmail: 'p@gdc.ac.in', proof: 'Staff ID 4411' });
    expect(repProofBody(draft)).toEqual({ designation: 'Principal', officialEmail: 'p@gdc.ac.in', proof: 'Staff ID 4411' });
    expect(repProofBody({ ...draft, officialEmail: ' ' }, ['p2'])).toEqual({ designation: 'Principal', officialEmail: null, proof: 'Staff ID 4411', proofPhotoIds: ['p2'] });
    expect(repProofBody(draft, [])).toHaveProperty('proofPhotoIds', []);
  });

  it('sends only what changed on the page, clearing the website and registration number with null', () => {
    const before = { ...page, website: 'https://gdc.ac.in', registrationNo: 'OU-114' };
    expect(patchBody(before, pageDraftOf(before))).toEqual({});
    expect(patchBody(before, { ...pageDraftOf(before), name: ' GDC Warangal ', website: '', registrationNo: ' ' })).toEqual({
      name: 'GDC Warangal',
      website: null,
      registrationNo: null,
    });
    expect(patchBody({ ...page, website: null, registrationNo: null }, { ...page, website: 'gdc.ac.in' })).toEqual({ website: 'https://gdc.ac.in' });
  });

  it('shows a minus only below zero', () => {
    expect(amountText(-250)).toBe('−₹2.50');
    expect(amountText(0)).toBe('₹0');
  });

  it('checks a bank account the way the API does', () => {
    const bank = { holderName: 'GDC Warangal', accountNumber: '123456789012', confirm: '123456789012', ifsc: 'SBIN0001234' };
    expect(checkBank(bank)).toEqual({});
    expect(checkBank({ ...bank, confirm: '1' }).confirm).toBeDefined();
    expect(Object.keys(checkBank({ holderName: '', accountNumber: '12', confirm: '12', ifsc: 'SBIN1234' }))).toEqual(['holderName', 'accountNumber', 'ifsc']);
  });
});

describe('duplicateOf and duplicateCopy', () => {
  const conflict = (path: string, existing: unknown) => new ApiError(409, 'This institution is already on Ruxstar', 'conflict', 'CONFLICT', [{ path, message: 'Same', existing }]);

  it('reads the institution found from a CONFLICT', () => {
    expect(duplicateOf(conflict('body/name', { id: 'i1', name: 'GDC', status: 'verified', communityId: 'c1' }))).toEqual({
      field: 'name',
      existing: { id: 'i1', name: 'GDC', status: 'verified', communityId: 'c1' },
    });
    expect(duplicateOf(conflict('body/registrationNo', { id: 'i1', name: 'GDC', status: 'pending', communityId: null }))?.field).toBe('registrationNo');
  });

  it('ignores other errors', () => {
    expect(duplicateOf(new ApiError(409, 'Taken', 'conflict', 'CONFLICT', []))).toBeNull();
    expect(duplicateOf(conflict('body/name', { id: 'i1' }))).toBeNull();
    expect(duplicateOf(new ApiError(400, 'Bad', 'validation', 'VALIDATION_FAILED', [{ path: 'body/name', message: 'x', existing: { id: 'i1', name: 'G', status: 'verified', communityId: null } }]))).toBeNull();
    expect(duplicateOf(new Error('x'))).toBeNull();
  });

  it('opens the community of a verified one, and says a waiting one is under review', () => {
    const verified = duplicateCopy({ field: 'name', existing: { id: 'i1', name: 'GDC', status: 'verified', communityId: 'c1' } });
    expect(verified).toMatchObject({ title: 'This college is already on Ruxstar', communityId: 'c1' });
    expect(verified.message).toContain('same name in the same city');
    for (const status of ['pending', 'suspended'] as const) {
      const waiting = duplicateCopy({ field: 'registrationNo', existing: { id: 'i1', name: 'GDC', status, communityId: status === 'suspended' ? 'c1' : null } });
      expect(waiting).toMatchObject({ title: 'This college is already waiting for review', communityId: null });
      expect(waiting.message).toContain('registration number');
    }
  });
});

describe('peopleToPick', () => {
  const person = (id: string, name: string, username: string | null = null) => ({ id, name, username, avatarUrl: null });
  const link = (id: string, name: string, status: 'active' | 'requested' | 'ended', course: string | null = 'B.Com') => ({
    id: `l${id}`,
    user: person(id, name, name.toLowerCase()),
    rollNo: null,
    course,
    year: 2,
    status,
    requestedAt: '2026-12-01T00:00:00.000Z',
    startAt: null,
    endAt: null,
    endReason: null,
    reason: null,
    rosterMatch: null,
    batch: null,
    enrollmentStart: null,
    enrollmentEnd: null,
    consentScope: ['profile' as const],
    consentGrantedAt: null,
    consentExpiresAt: null,
    consentWithdrawnAt: null,
    accessActive: status === 'active',
    revenueEligible: status === 'active',
    courseEndAt: null,
    departureKind: null,
    correctionFields: [],
    correctionRequestedAt: null,
  });

  it('lists verified representatives first, then linked students, each once', () => {
    const reps = [
      { user: person('r1', 'Principal Rao'), status: 'verified' as const, designation: 'Principal' },
      { user: person('r2', 'Asked Rep'), status: 'pending' as const, designation: 'Dean' },
    ];
    const students = [link('s1', 'Asha', 'active'), link('s2', 'Ravi', 'requested'), link('r1', 'Principal Rao', 'active'), link('s3', 'Meena', 'active', null)];
    expect(peopleToPick(reps, students).map((p) => [p.person.id, p.line])).toEqual([
      ['r1', 'Representative · Principal'],
      ['s1', 'B.Com · Year 2'],
      ['s3', 'Year 2'],
    ]);
  });

  it('searches representatives by name or username, and leaves students to the API', () => {
    const reps = [
      { user: person('r1', 'Principal Rao', 'rao'), status: 'verified' as const, designation: 'Principal' },
      { user: person('r2', 'Dean Meena', 'dean'), status: 'verified' as const, designation: 'Dean' },
    ];
    const students = [link('s1', 'Asha', 'active')];
    expect(peopleToPick(reps, students, ' mee').map((p) => p.person.id)).toEqual(['r2', 's1']);
    expect(peopleToPick(reps, students, 'RAO').map((p) => p.person.id)).toEqual(['r1', 's1']);
  });

  it('adds former students after current ones when asked', () => {
    const students = [link('s1', 'Asha', 'ended'), link('s2', 'Meena', 'active'), link('s3', 'Ravi', 'requested')];
    expect(peopleToPick([], students).map((p) => p.person.id)).toEqual(['s2']);
    expect(peopleToPick([], students, '', { former: true }).map((p) => [p.person.id, p.line])).toEqual([
      ['s2', 'B.Com · Year 2'],
      ['s1', 'Former student · B.Com · Year 2'],
    ]);
  });
});