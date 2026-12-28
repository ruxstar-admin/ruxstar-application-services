import type { IssuedCertificate } from '@/types/certificate';
import { correctionOf, emptyRecord, issueBody, marksLine, recordErrors, type RecordDraft } from '../records';

const NOW = Date.parse('2026-12-23T20:00:00Z');
const draft: RecordDraft = { ...emptyRecord(NOW), issuerId: 'is1', userId: 'u1', title: '  Best volunteer ' };

describe('academic records', () => {
  it('starts as a certificate dated today in India', () => {
    expect(draft).toMatchObject({ kind: 'certificate', issuedOn: '2026-12-24' });
  });

  it('issues only what was filled in, trimmed', () => {
    expect(JSON.parse(JSON.stringify(issueBody(draft)))).toEqual({ issuerId: 'is1', userId: 'u1', kind: 'certificate', title: 'Best volunteer', issuedOn: '2026-12-24' });
    expect(issueBody({ ...draft, kind: 'marksheet', score: '78', maxScore: '100', percentage: '78', subjects: [{ name: ' Maths ', score: '40', maxScore: '', grade: 'A' }] }).marks).toEqual({
      score: '78',
      maxScore: '100',
      grade: null,
      percentage: 78,
      subjects: [{ name: 'Maths', score: '40', maxScore: null, grade: 'A' }],
    });
  });

  it('says what stops it being issued', () => {
    expect(recordErrors(draft, NOW)).toEqual({});
    expect(Object.keys(recordErrors({ ...emptyRecord(NOW), title: 'ab', issuedOn: '2027-01-01' }, NOW))).toEqual(['issuer', 'student', 'title', 'issuedOn']);
    expect(recordErrors({ ...draft, kind: 'marksheet' }, NOW).marks).toBeDefined();
    expect(recordErrors({ ...draft, grade: 'A' }, NOW).marks).toBeDefined();
    expect(recordErrors({ ...draft, score: '9', percentage: '101' }, NOW).percentage).toBeDefined();
    expect(recordErrors({ ...draft, score: '9', subjects: [{ name: 'Maths', score: '', maxScore: '', grade: '' }] }, NOW).subjects).toBeDefined();
  });

  it('writes marks on one line', () => {
    expect(marksLine({ score: '78', maxScore: '100', grade: 'A', percentage: 78 })).toBe('78 out of 100 · Grade A · 78%');
    expect(marksLine({ score: 'Pass', maxScore: null, grade: null })).toBe('Pass');
  });

  it('corrects only what changed', () => {
    const saved = {
      issuer: { id: 'is1' },
      student: { id: 'u1' },
      kind: 'certificate',
      title: 'Best volunteer',
      description: '',
      issuedOn: '2026-12-20',
      period: '2026',
      eventOrCourse: null,
      marks: null,
      feedback: null,
      internalNotes: null,
      file: null,
      pdf: { name: 'a.pdf', bytes: 10 },
    } as unknown as IssuedCertificate;
    const same: RecordDraft = { ...draft, issuedOn: '2026-12-20', period: '2026', pdf: { id: null, name: 'a.pdf', bytes: 10 } };
    expect(correctionOf(saved, same)).toEqual({});
    expect(correctionOf(saved, { ...same, title: 'Best leader', period: '', pdf: null })).toEqual({ title: 'Best leader', period: null, pdfFileId: null });
  });
});
