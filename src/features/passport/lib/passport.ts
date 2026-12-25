import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import { dayOf, realDay } from '@/features/certificates/lib/certificates';
import type { PassportAttachment, PassportEntry, PassportEntryFields, PassportSection } from '@/types/passport';

export const TITLE_MIN = 2;
export const TITLE_MAX = 120;
export const LINE_MAX = 120;
export const DESCRIPTION_MAX = 2000;
export const URL_MAX = 500;
export const TAGS_MAX = 15;
export const TAG_MAX = 40;
export const FILE_MAX_MB = 15;

interface SectionInfo {
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  /** What the title, organization and subtitle fields are called in this section. */
  fields: { title: string; organization: string; subtitle: string };
}

export const SECTIONS: Record<PassportSection, SectionInfo> = {
  education: { label: 'Education', icon: 'school-outline', fields: { title: 'Course or degree', organization: 'School or college', subtitle: 'Specialisation or grade' } },
  career: { label: 'Career', icon: 'briefcase-outline', fields: { title: 'Role', organization: 'Company', subtitle: 'Type, like Internship' } },
  skills: { label: 'Skills', icon: 'bulb-outline', fields: { title: 'Skill', organization: 'Where you learned it', subtitle: 'Level' } },
  achievements: { label: 'Achievements', icon: 'trophy-outline', fields: { title: 'Achievement', organization: 'Given by', subtitle: 'Position or award' } },
  projects: { label: 'Projects', icon: 'construct-outline', fields: { title: 'Project name', organization: 'Team or organisation', subtitle: 'Your role' } },
  portfolio: { label: 'Portfolio', icon: 'images-outline', fields: { title: 'Name of the work', organization: 'Client or organisation', subtitle: 'Kind of work' } },
};

export const SECTION_KEYS = Object.keys(SECTIONS) as PassportSection[];
export const SECTION_OPTIONS = SECTION_KEYS.map((key) => ({ key, label: SECTIONS[key].label }));

export const isSection = (value: string | undefined): value is PassportSection => !!value && Object.hasOwn(SECTIONS, value);

type Period = Pick<PassportEntryFields, 'startDate' | 'endDate' | 'ongoing'>;

/** "1 May 2025 – 31 Jul 2025", "1 Aug 2023 – now", one date alone, or null when undated. */
export function periodText({ startDate, endDate, ongoing }: Period): string | null {
  if (ongoing) return startDate ? `${dayOf(startDate)} – now` : 'Ongoing';
  if (startDate && endDate && startDate !== endDate) return `${dayOf(startDate)} – ${dayOf(endDate)}`;
  if (startDate) return dayOf(startDate);
  return endDate ? `Until ${dayOf(endDate)}` : null;
}

/** "Acme Labs · 1 May 2025 – 31 Jul 2025", leaving out what is missing. */
export const entryLine = (e: Period & Pick<PassportEntryFields, 'organization' | 'subtitle'>) => [e.organization ?? e.subtitle, periodText(e)].filter(Boolean).join(' · ');

/** The form as typed. Dates are `YYYY-MM-DD` or empty, tags are separated by commas. */
export interface EntryDraft {
  section: PassportSection;
  title: string;
  organization: string;
  subtitle: string;
  description: string;
  startDate: string;
  endDate: string;
  ongoing: boolean;
  url: string;
  tags: string;
}

export const emptyDraft = (section: PassportSection): EntryDraft => ({
  section,
  title: '',
  organization: '',
  subtitle: '',
  description: '',
  startDate: '',
  endDate: '',
  ongoing: false,
  url: '',
  tags: '',
});

export const draftOf = (e: PassportEntry): EntryDraft => ({
  section: e.section,
  title: e.title,
  organization: e.organization ?? '',
  subtitle: e.subtitle ?? '',
  description: e.description,
  startDate: e.startDate ?? '',
  endDate: e.endDate ?? '',
  ongoing: e.ongoing,
  url: e.url ?? '',
  tags: e.tags.join(', '),
});

/** Tags split on commas, trimmed, each once whatever its capitals. */
export function tagsOf(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter((t) => {
      const key = t.toLowerCase();
      if (!t || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

const WEB_LINK = /^https?:\/\/[^\s/?#:@]+\.[^\s/?#:@]+(:\d+)?([/?#]\S*)?$/i;

/** A web link, with `https://` added when it was left out; null when it isn't one. */
export function webLink(text: string): string | null {
  const typed = text.trim();
  const link = /^https?:\/\//i.test(typed) ? typed.replace(/^https?/i, (s) => s.toLowerCase()) : `https://${typed}`;
  return link.length <= URL_MAX && WEB_LINK.test(link) ? link : null;
}

export type DraftErrors = Partial<Record<keyof EntryDraft, string>>;

/** What is wrong with each field, by the API's rules. Empty when it can be saved. */
export function draftErrors(d: EntryDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (d.title.trim().length < TITLE_MIN) errors.title = `Use at least ${TITLE_MIN} characters.`;
  if (d.startDate && !realDay(d.startDate)) errors.startDate = 'Use a real date.';
  if (!d.ongoing && d.endDate) {
    if (!realDay(d.endDate)) errors.endDate = 'Use a real date.';
    else if (d.startDate && !errors.startDate && d.endDate < d.startDate) errors.endDate = 'The end can’t be before the start.';
  }
  if (d.url.trim() && !webLink(d.url)) errors.url = 'Use a web link, like https://example.com.';
  const tags = tagsOf(d.tags);
  if (tags.length > TAGS_MAX) errors.tags = `Up to ${TAGS_MAX} tags.`;
  else if (tags.some((t) => t.length > TAG_MAX)) errors.tags = `Each tag can be up to ${TAG_MAX} characters.`;
  return errors;
}

/** The entry to send. Only for a draft without errors. */
export const fieldsOf = (d: EntryDraft): PassportEntryFields => ({
  section: d.section,
  title: d.title.trim(),
  organization: d.organization.trim() || null,
  subtitle: d.subtitle.trim() || null,
  description: d.description.trim(),
  startDate: d.startDate || null,
  endDate: d.ongoing ? null : d.endDate || null,
  ongoing: d.ongoing,
  url: d.url.trim() ? webLink(d.url) : null,
  tags: tagsOf(d.tags),
});

/** The fields that differ from the saved entry; empty when nothing changed. */
export function changedFields(saved: PassportEntry, next: PassportEntryFields): Partial<PassportEntryFields> {
  const keys = Object.keys(next) as (keyof PassportEntryFields)[];
  return Object.fromEntries(keys.filter((k) => JSON.stringify(saved[k]) !== JSON.stringify(next[k])).map((k) => [k, next[k]]));
}

const TYPE_BY_EXTENSION: Record<string, PassportAttachment['contentType']> = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
export const FILE_TYPES = [...new Set(Object.values(TYPE_BY_EXTENSION))];

/** The type to send a picked file as, from what the phone says or its extension; null when the API doesn't take it. */
export function fileTypeOf(file: { name: string; mimeType?: string | null }): PassportAttachment['contentType'] | null {
  const told = FILE_TYPES.find((t) => t === file.mimeType);
  return told ?? TYPE_BY_EXTENSION[/\.([a-z]+)$/i.exec(file.name.trim())?.[1]?.toLowerCase() ?? ''] ?? null;
}

/** Why a picked file can't be attached, or null. */
export function fileProblem(file: { name: string; mimeType?: string | null; size?: number | null }): string | null {
  if (!fileTypeOf(file)) return 'Use a PDF, JPEG or PNG.';
  if (file.size === 0) return 'That file is empty.';
  return (file.size ?? 0) > FILE_MAX_MB * 1024 * 1024 ? `Files can be up to ${FILE_MAX_MB} MB.` : null;
}
