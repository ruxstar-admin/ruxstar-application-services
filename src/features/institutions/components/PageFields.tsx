import { InputField } from '@/components/ui/InputField';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import type { InstitutionType } from '@/types/institution';
import { TYPE_OPTIONS, type PageDraft } from '../lib/institution';

/** The institution's name, type, place, about, website and registration number. */
export function PageFields({
  draft,
  errors,
  onChange,
}: {
  draft: PageDraft;
  errors: Partial<Record<keyof PageDraft, string>>;
  onChange: <K extends keyof PageDraft>(field: K, value: PageDraft[K]) => void;
}) {
  return (
    <>
      <InputField label="Full name" value={draft.name} onChangeText={(v) => onChange('name', v)} maxLength={120} placeholder="As on its letterhead" error={errors.name} />
      <KeyedSelectField label="Type" value={draft.type} options={TYPE_OPTIONS} onChange={(v) => onChange('type', v as InstitutionType)} />
      <InputField label="City" value={draft.city} onChangeText={(v) => onChange('city', v)} maxLength={60} error={errors.city} />
      <InputField label="Address" value={draft.address} onChangeText={(v) => onChange('address', v)} maxLength={300} multiline error={errors.address} />
      <InputField
        label="About"
        value={draft.about}
        onChangeText={(v) => onChange('about', v)}
        maxLength={2000}
        multiline
        showCount
        placeholder="Courses, history, what students should know"
        error={errors.about}
      />
      <InputField
        label="Website (optional)"
        value={draft.website}
        onChangeText={(v) => onChange('website', v)}
        maxLength={200}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="https://"
        error={errors.website}
      />
      <InputField
        label="Registration or affiliation number (optional)"
        value={draft.registrationNo}
        onChangeText={(v) => onChange('registrationNo', v)}
        maxLength={60}
        autoCapitalize="characters"
        error={errors.registrationNo}
      />
    </>
  );
}
