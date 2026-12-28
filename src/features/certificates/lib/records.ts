import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { CertificateCorrection, CertificateIssue, IssuedCertificate, RecordKind, RecordMarks, RecordVersion } from '@/types/certificate';
import { DESCRIPTION_MAX, issuedOnOk, TITLE_MAX, TITLE_MIN, todayInIndia } from './certificates';

export const PERIOD_MAX = 80;
export const EVENT_MAX = 120;
export const FEEDBACK_MAX = 2000;
export const SUBJECTS_MAX = 30;
const SUBJECT_MAX = 80;
const SCORE_MAX = 40;
const GRADE_MAX = 20;

export const KINDS: Record<RecordKind, { label: string; icon: ComponentProps<typeof Ionicons>['name']; example: string }> = {
  certificate: { label: 'Certificate', icon: 'ribbon-outline', example: 'For example, Best volunteer 2026' },
  marksheet: { label: 'Marksheet', icon: 'document-text-outline', example: 'For example, Semester 4 marks' },
  achievement: { label: 'Achievement', icon: 'trophy-outline', example: 'For example, First place, state hackathon' },
  academic_review: { label: 'Academic review', icon: 'reader-outline', example: 'For example, Final year project review' },
};
export const KIND_OPTIONS = (Object.keys(KINDS) as RecordKind[]).map((key) => ({ key, label: KINDS[key].label }));

export const VERSION_ACTION: Record<RecordVersion['action'], string> = { issued: 'Issued', corrected: 'Corrected', revoked: 'Revoked' };

/** "78 out of 100 · Grade A · 78%" */
export const marksLine = (m: Pick<RecordMarks, 'score' | 'maxScore' | 'grade'> & { percentage?: number | null }) =>
  [m.maxScore ? `${m.score} out of ${m.maxScore}` : m.score, m.grade ? `Grade ${m.grade}` : null, m.percentage != null ? `${m.percentage}%` : null].filter(Boolean).join(' · ');

export interface SubjectDraft {
  name: string;
  score: string;
  maxScore: string;
  grade: string;
}

export const emptySubject: SubjectDraft = { name: '', score: '', maxScore: '', grade: '' };

/** A file on the form: `id` once uploaded here, null for the one the record already has. */
interface DraftFile {
  id: string | null;
}

export interface RecordDraft {
  issuerId: string | null;
  userId: string | null;
  kind: RecordKind;
  title: string;
  description: string;
  issuedOn: string;
  period: string;
  eventOrCourse: string;
  score: string;
  maxScore: string;
  grade: string;
  percentage: string;
  subjects: SubjectDraft[];
  feedback: string;
  internalNotes: string;
  photo: (DraftFile & { url: string }) | null;
  pdf: (DraftFile & { name: string; bytes: number }) | null;
}

export const emptyRecord = (now = Date.now()): RecordDraft => ({
  issuerId: null,
  userId: null,
  kind: 'certificate',
  title: '',
  description: '',
  issuedOn: todayInIndia(now),
  period: '',
  eventOrCourse: '',
  score: '',
  maxScore: '',
  grade: '',
  percentage: '',
  subjects: [],
  feedback: '',
  internalNotes: '',
  photo: null,
  pdf: null,
});

export const draftOfRecord = (r: IssuedCertificate): RecordDraft => ({
  issuerId: r.issuer.id,
  userId: r.student.id,
  kind: r.kind,
  title: r.title,
  description: r.description,
  issuedOn: r.issuedOn,
  period: r.period ?? '',
  eventOrCourse: r.eventOrCourse ?? '',
  score: r.marks?.score ?? '',
  maxScore: r.marks?.maxScore ?? '',
  grade: r.marks?.grade ?? '',
  percentage: r.marks?.percentage?.toString() ?? '',
  subjects: (r.marks?.subjects ?? []).map((s) => ({ name: s.name, score: s.score, maxScore: s.maxScore ?? '', grade: s.grade ?? '' })),
  feedback: r.feedback ?? '',
  internalNotes: r.internalNotes ?? '',
  photo: r.file ? { id: null, url: r.file.url } : null,
  pdf: r.pdf ? { id: null, name: r.pdf.name, bytes: r.pdf.bytes } : null,
});

const trimmed = (s: SubjectDraft): SubjectDraft => ({ name: s.name.trim(), score: s.score.trim(), maxScore: s.maxScore.trim(), grade: s.grade.trim() });
const isBlank = (s: SubjectDraft) => !s.name && !s.score && !s.maxScore && !s.grade;
const subjectsOf = (d: RecordDraft) => d.subjects.map(trimmed).filter((s) => !isBlank(s));

/** The marks as the API takes them; null when none were typed. */
export function marksOf(d: RecordDraft): RecordMarks | null {
  const score = d.score.trim();
  if (!score) return null;
  return {
    score,
    maxScore: d.maxScore.trim() || null,
    grade: d.grade.trim() || null,
    percentage: d.percentage.trim() ? Number(d.percentage) : null,
    subjects: subjectsOf(d).map((s) => ({ name: s.name, score: s.score, maxScore: s.maxScore || null, grade: s.grade || null })),
  };
}

export type RecordErrors = Partial<Record<'issuer' | 'student' | 'title' | 'issuedOn' | 'marks' | 'percentage' | 'subjects', string>>;

/** What stops the record being issued, by the API's rules. */
export function recordErrors(d: RecordDraft, now = Date.now()): RecordErrors {
  const errors: RecordErrors = {};
  const title = d.title.trim();
  if (!d.issuerId) errors.issuer = 'Choose who issues it.';
  if (!d.userId) errors.student = 'Pick the student.';
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) errors.title = `Use ${TITLE_MIN} to ${TITLE_MAX} characters.`;
  if (!issuedOnOk(d.issuedOn, now)) errors.issuedOn = 'Use a real date, today or before.';
  const subjects = subjectsOf(d);
  const other = d.maxScore.trim() || d.grade.trim() || d.percentage.trim() || subjects.length;
  if (!d.score.trim() && other) errors.marks = 'Add the overall score too.';
  if (!d.score.trim() && d.kind === 'marksheet') errors.marks = 'A marksheet needs its overall score.';
  if (d.percentage.trim()) {
    const n = Number(d.percentage);
    if (!Number.isFinite(n) || n < 0 || n > 100) errors.percentage = 'Use a number from 0 to 100.';
  }
  if (subjects.some((s) => !s.name || !s.score)) errors.subjects = 'Every subject needs a name and a score.';
  else if (subjects.some((s) => s.name.length > SUBJECT_MAX || s.score.length > SCORE_MAX || s.maxScore.length > SCORE_MAX || s.grade.length > GRADE_MAX)) {
    errors.subjects = 'A subject’s name or score is too long.';
  }
  return errors;
}

/** The body to preview and issue. Only for a draft without errors. */
export function issueBody(d: RecordDraft): CertificateIssue {
  const text = (value: string) => value.trim() || undefined;
  return {
    issuerId: d.issuerId ?? '',
    userId: d.userId ?? '',
    kind: d.kind,
    title: d.title.trim(),
    issuedOn: d.issuedOn,
    description: text(d.description)?.slice(0, DESCRIPTION_MAX),
    period: text(d.period),
    eventOrCourse: text(d.eventOrCourse),
    marks: marksOf(d) ?? undefined,
    feedback: text(d.feedback),
    internalNotes: text(d.internalNotes),
    fileId: d.photo?.id ?? undefined,
    pdfFileId: d.pdf?.id ?? undefined,
  };
}

/** The changed fields to send as a correction, without its reason; empty when nothing changed. */
export function correctionOf(saved: IssuedCertificate, d: RecordDraft): Omit<CertificateCorrection, 'reason'> {
  const before = draftOfRecord(saved);
  const out: Omit<CertificateCorrection, 'reason'> = {};
  if (d.kind !== before.kind) out.kind = d.kind;
  if (d.title.trim() !== before.title) out.title = d.title.trim();
  if (d.description.trim() !== before.description) out.description = d.description.trim();
  if (d.issuedOn !== before.issuedOn) out.issuedOn = d.issuedOn;
  for (const key of ['period', 'eventOrCourse', 'feedback', 'internalNotes'] as const) {
    if (d[key].trim() !== before[key]) out[key] = d[key].trim() || null;
  }
  if (JSON.stringify(marksOf(d)) !== JSON.stringify(marksOf(before))) out.marks = marksOf(d);
  if (d.photo?.id) out.fileId = d.photo.id;
  else if (!d.photo && before.photo) out.fileId = null;
  if (d.pdf?.id) out.pdfFileId = d.pdf.id;
  else if (!d.pdf && before.pdf) out.pdfFileId = null;
  return out;
}
