import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { usePhotoUpload, type UploadedPhoto } from '@/features/institutions/components/PhotoPicker';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { CertificateService } from '@/services/certificate-service';
import type { CertificateIssuer, IssuerPatch } from '@/types/certificate';
import { ISSUER_MAX, ISSUER_MIN } from '../lib/certificates';

const logoUrl = (i: Pick<CertificateIssuer, 'logo'>) => i.logo?.smaller?.[0]?.url ?? i.logo?.url ?? null;

function Logo({ url, size = 44 }: { url: string | null; size?: number }) {
  return (
    <View style={[styles.logo, { width: size, height: size }]}>
      {url ? <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} /> : <Ionicons name="business-outline" size={20} color={Brand.primarySoft} />}
    </View>
  );
}

/** Adds an issuer, or with `issuer` renames it or changes its logo. `null` in `logo` removes it. */
function IssuerSheet({
  institutionId,
  issuer,
  visible,
  onDone,
  onClose,
}: {
  institutionId: string;
  issuer: CertificateIssuer | null;
  visible: boolean;
  onDone: (issuer: CertificateIssuer) => void;
  onClose: () => void;
}) {
  const token = useAuthToken();
  const upload = usePhotoUpload();
  const [name, setName] = useState(issuer?.name ?? '');
  const [logo, setLogo] = useState<UploadedPhoto | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const shownLogo = logo === undefined ? (issuer ? logoUrl(issuer) : null) : (logo?.url ?? null);
  const trimmed = name.trim();
  const ready = trimmed.length >= ISSUER_MIN && trimmed.length <= ISSUER_MAX && (!issuer || trimmed !== issuer.name || logo !== undefined);

  const save = async () => {
    setSaving(true);
    setFailure(null);
    try {
      let after: CertificateIssuer;
      if (issuer) {
        const body: IssuerPatch = { ...(trimmed !== issuer.name ? { name: trimmed } : {}), ...(logo !== undefined ? { logoId: logo?.id ?? null } : {}) };
        after = await withActionKey('certificate-issuer-edit', { id: issuer.id, body }, (idempotencyKey) =>
          CertificateService.updateIssuer(token, institutionId, issuer.id, body, { idempotencyKey }),
        );
      } else {
        const body = { name: trimmed, ...(logo ? { logoId: logo.id } : {}) };
        after = await withActionKey('certificate-issuer-add', { id: institutionId, body }, (idempotencyKey) =>
          CertificateService.addIssuer(token, institutionId, body, { idempotencyKey }),
        );
      }
      Feedback.success();
      onDone(after);
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const pickLogo = async () => {
    const photo = await upload.pick({ aspect: [1, 1] });
    if (photo) setLogo(photo);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={issuer ? 'Edit issuer' : 'Add an issuer'}>
      <View style={styles.sheet}>
        <Text style={styles.small}>
          {issuer ? 'Certificates already issued keep the name they were issued under.' : 'A department, club or cell of the college that gives certificates, like “NSS Unit”.'}
        </Text>
        <InputField label="Name" value={name} onChangeText={setName} placeholder="For example, Department of Physics" maxLength={ISSUER_MAX} autoFocus={!issuer} />
        <View style={styles.logoRow}>
          <Logo url={shownLogo} size={56} />
          <View style={styles.logoLinks}>
            <TextLink label={upload.busy ? 'Uploading…' : shownLogo ? 'Change logo' : 'Add a logo'} onPress={() => void pickLogo()} />
            {shownLogo ? <TextLink label="Remove logo" muted onPress={() => setLogo(null)} /> : null}
          </View>
        </View>
        {upload.failure ? <ErrorBanner message={upload.failure} /> : null}
        {failure ? <ErrorBanner message={failure} /> : null}
        <PrimaryButton label={issuer ? 'Save' : 'Add issuer'} onPress={() => void save()} disabled={!ready || upload.busy} loading={saving} />
        <PrimaryButton label="Cancel" variant="outline" onPress={onClose} disabled={saving} />
      </View>
    </BottomSheet>
  );
}

/** Who issues an institution's certificates: its departments and clubs, by name, for its verified representatives. */
export function IssuersScreen() {
  const token = useAuthToken();
  const { id } = useLocalSearchParams<{ id: string }>();
  const issuers = useAsyncResource(() => CertificateService.issuers(token, id).then((p) => p.items), id);
  const [editing, setEditing] = useState<CertificateIssuer | 'new' | null>(null);

  const done = (after: CertificateIssuer) => {
    issuers.setData((prev) => {
      const rest = (prev ?? []).filter((i) => i.id !== after.id);
      return [...rest, after].sort((a, b) => a.name.localeCompare(b.name));
    });
    setEditing(null);
  };

  return (
    <ScreenContainer title="Issuers" footer={<PrimaryButton label="Add an issuer" onPress={() => setEditing('new')} />}>
      <Text style={styles.lead}>Every certificate comes from one of these, with its name and logo. Checks of a credential ID show them too.</Text>
      <AsyncBoundary loading={issuers.loading && !issuers.data} error={issuers.error} hasData={!!issuers.data} onRetry={issuers.reload}>
        {issuers.data?.length ? (
          issuers.data.map((issuer) => (
            <Pressable
              key={issuer.id}
              accessibilityRole="button"
              accessibilityLabel={`${issuer.name}. Edit`}
              onPress={() => setEditing(issuer)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Logo url={logoUrl(issuer)} />
              <Text style={styles.name}>{issuer.name}</Text>
              <Ionicons name="create-outline" size={18} color={Brand.textMuted} />
            </Pressable>
          ))
        ) : (
          <Notice text="No issuers yet. Add one, like a department or a club, before issuing certificates." />
        )}
      </AsyncBoundary>
      {editing ? (
        <IssuerSheet
          key={editing === 'new' ? 'new' : editing.id}
          institutionId={id}
          issuer={editing === 'new' ? null : editing}
          visible
          onDone={done}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { ...Typography.body, color: Brand.textMuted },
  small: { ...Typography.caption, color: Brand.textMuted },
  sheet: { gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  pressed: { opacity: 0.8 },
  name: { ...Typography.bodyStrong, color: Brand.text, flex: 1 },
  logo: { borderRadius: Radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.bg },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  logoLinks: { gap: Spacing.two },
});
