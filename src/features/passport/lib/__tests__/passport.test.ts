import type { PassportEntry } from '@/types/passport';
import { changedFields, draftErrors, draftOf, emptyDraft, entryLine, fieldsOf, fileProblem, fileTypeOf, isSection, periodText, tagsOf, webLink } from '../passport';

const saved: PassportEntry = {
  id: 'e1',
  section: 'career',
  title: 'Software Intern',
  organization: 'Acme Labs',
  subtitle: null,
  description: '',
  startDate: '2025-05-01',
  endDate: '2025-07-31',
  ongoing: false,
  url: null,
  tags: ['Node'],
  verification: 'self_added',
  attachment: null,
  shown: false,
  createdAt: '2025-08-01T00:00:00.000Z',
  updatedAt: '2025-08-01T00:00:00.000Z',
};

describe('passport', () => {
  it('writes the period and the line', () => {
    expect(periodText(saved)).toBe('1 May 2025 – 31 Jul 2025');
    expect(periodText({ startDate: '2023-08-01', endDate: null, ongoing: true })).toBe('1 Aug 2023 – now');
    expect(periodText({ startDate: null, endDate: null, ongoing: true })).toBe('Ongoing');
    expect(periodText({ startDate: null, endDate: '2025-07-31', ongoing: false })).toBe('Until 31 Jul 2025');
    expect(periodText({ startDate: null, endDate: null, ongoing: false })).toBeNull();
    expect(entryLine(saved)).toBe('Acme Labs · 1 May 2025 – 31 Jul 2025');
    expect(entryLine({ organization: null, subtitle: 'Advanced', startDate: null, endDate: null, ongoing: false })).toBe('Advanced');
  });

  it('knows its sections', () => {
    expect(isSection('skills')).toBe(true);
    expect(isSection('toString')).toBe(false);
    expect(isSection(undefined)).toBe(false);
  });

  it('takes only web links, adding https', () => {
    expect(webLink(' github.com/me ')).toBe('https://github.com/me');
    expect(webLink('http://example.com:8080/a?b=1')).toBe('http://example.com:8080/a?b=1');
    expect(webLink('HTTPS://example.com')).toBe('https://example.com');
    for (const bad of ['javascript:alert(1)', 'ftp://example.com', 'mailto:a@b.com', 'my site', 'localhost', `example.com/${'a'.repeat(500)}`]) expect(webLink(bad)).toBeNull();
  });

  it('splits tags and drops repeats', () => {
    expect(tagsOf('TypeScript, Fastify,, typescript ')).toEqual(['TypeScript', 'Fastify']);
  });

  it('finds what is wrong with a draft', () => {
    const ok = { ...emptyDraft('career'), title: 'Intern' };
    expect(draftErrors(ok)).toEqual({});
    expect(draftErrors({ ...ok, title: ' a ' }).title).toBeDefined();
    expect(draftErrors({ ...ok, startDate: '2026-02-30' }).startDate).toBeDefined();
    expect(draftErrors({ ...ok, startDate: '2026-05-10', endDate: '2026-05-01' }).endDate).toBeDefined();
    expect(draftErrors({ ...ok, startDate: '2026-05-10', endDate: '2026-05-10' })).toEqual({});
    expect(draftErrors({ ...ok, url: 'not a link' }).url).toBeDefined();
    expect(draftErrors({ ...ok, tags: Array.from({ length: 16 }, (_, i) => `t${i}`).join(',') }).tags).toBeDefined();
    expect(draftErrors({ ...ok, tags: 'x'.repeat(41) }).tags).toBeDefined();
  });

  it('never sends an end date for something ongoing', () => {
    const draft = { ...draftOf(saved), ongoing: true };
    expect(draftErrors(draft)).toEqual({});
    expect(changedFields(saved, fieldsOf(draft))).toEqual({ endDate: null, ongoing: true });
  });

  it('sends only what changed', () => {
    expect(changedFields(saved, fieldsOf(draftOf(saved)))).toEqual({});
    expect(changedFields(saved, fieldsOf({ ...draftOf(saved), organization: '', tags: 'Node, Mongo' }))).toEqual({ organization: null, tags: ['Node', 'Mongo'] });
  });

  it('takes PDF, JPEG and PNG up to 15 MB', () => {
    expect(fileTypeOf({ name: 'Offer.PDF' })).toBe('application/pdf');
    expect(fileTypeOf({ name: 'scan', mimeType: 'image/png' })).toBe('image/png');
    expect(fileTypeOf({ name: 'a.docx', mimeType: 'application/msword' })).toBeNull();
    expect(fileProblem({ name: 'a.jpg', size: 15 * 1024 * 1024 })).toBeNull();
    expect(fileProblem({ name: 'a.jpg', size: 15 * 1024 * 1024 + 1 })).toMatch('15 MB');
    expect(fileProblem({ name: 'a.jpg', size: 0 })).toBeTruthy();
    expect(fileProblem({ name: 'a.zip', size: 10 })).toBeTruthy();
  });
});
