import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Typography } from '@/constants/theme';
import { errorText } from '@/features/events/lib/messages';
import { digitsOnly } from '@/features/kyc/lib/validators';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { InstitutionService } from '@/services/institution-service';
import { checkBank, type BankDraft } from '../lib/institution';

/** The institution's bank account, where Ruxstar pays its share. Replaces the one set before. */
export function BankScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [draft, setDraft] = useState<BankDraft>({ holderName: '', accountNumber: '', confirm: '', ifsc: '' });
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [apiErrors, setApiErrors] = useState<Partial<Record<keyof BankDraft, string>>>({});
  const errors = { ...(shown ? checkBank(draft) : {}), ...apiErrors };

  const set = (field: keyof BankDraft) => (text: string) => {
    const value = field === 'ifsc' ? text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11) : field === 'holderName' ? text : digitsOnly(text, 18);
    setDraft((d) => ({ ...d, [field]: value }));
    setApiErrors({});
  };

  const save = async () => {
    setShown(true);
    if (Object.keys(checkBank(draft)).length) return;
    setSaving(true);
    setFailure(null);
    const body = { holderName: draft.holderName.trim(), accountNumber: draft.accountNumber, ifsc: draft.ifsc };
    try {
      await withActionKey('institution-bank', { id, body }, (idempotencyKey) => InstitutionService.setBank(token, id, body, { idempotencyKey }));
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      const field = err instanceof ApiError ? (['accountNumber', 'ifsc', 'holderName'] as const).find((f) => err.detailFor(f)) : undefined;
      if (field && err instanceof ApiError) setApiErrors({ [field]: err.detailFor(field)!.message });
      else setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer title="Bank account" footer={<PrimaryButton label="Save bank account" onPress={save} loading={saving} />}>
      <Text style={styles.lead}>The institution’s own account. Ruxstar pays its share here after each month closes. Only the last 4 digits are shown again.</Text>
      <InputField label="Name on the account" value={draft.holderName} onChangeText={set('holderName')} maxLength={100} error={errors.holderName} />
      <InputField label="Account number" value={draft.accountNumber} onChangeText={set('accountNumber')} keyboardType="number-pad" maxLength={18} error={errors.accountNumber} />
      <InputField label="Account number again" value={draft.confirm} onChangeText={set('confirm')} keyboardType="number-pad" maxLength={18} error={errors.confirm} />
      <InputField label="IFSC" value={draft.ifsc} onChangeText={set('ifsc')} autoCapitalize="characters" autoCorrect={false} maxLength={11} placeholder="YESB0000262" error={errors.ifsc} />
      {failure ? <ErrorBanner message={failure} onRetry={save} /> : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
});
