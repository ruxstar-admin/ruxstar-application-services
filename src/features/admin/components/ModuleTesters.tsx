import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Typography } from '@/constants/theme';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { timeAgo } from '@/lib/time';
import { AdminService } from '@/services/admin-service';
import type { AccountRow, ModuleName, ModuleTester } from '@/types/admin';
import { useCan } from '../access';
import { MODULE_LABEL } from '../labels';
import { matchesPerson } from '../lib/filters';
import { testerBlock, testersIntro } from '../lib/modules';
import { PeopleSearch } from './filters';
import { Card, Note, Row, Section, consoleStyles, errorText } from './parts';

/** Lists longer than this get a filter box. */
const FILTER_FROM = 5;

const nameOf = (u: { name: string; username: string }) => u.name || `@${u.username}`;

/** Who can use a module while it's switched off, besides Ruxstar staff; those who manage modules add and remove them. */
export function ModuleTesters({ module, live }: { module: ModuleName; live: boolean }) {
  const token = useAuthToken();
  const canManage = useCan('modules.manage');
  const label = MODULE_LABEL[module];
  const { data: testers, loading, error, reload, setData } = useAsyncResource(() => AdminService.testers(token, module), `testers-${module}`);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ModuleTester | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const shown = useMemo(() => (testers ?? []).filter((t) => matchesPerson(t.user, query)), [testers, query]);

  const change = async (action: 'add' | 'remove', userId: string, message: string) => {
    setBusy(true);
    setFailure(null);
    setDone(null);
    try {
      const next = await withActionKey(`module-tester-${action}`, { module, userId }, (key) =>
        action === 'add' ? AdminService.addTester(token, module, userId, key) : AdminService.removeTester(token, module, userId, key),
      );
      setData(next);
      Feedback.success();
      setDone(message);
      return true;
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async (person: AccountRow) => {
    if (busy) return;
    if (await change('add', person.id, `${nameOf(person)} can use ${label} while it's off.`)) setAdding(false);
  };

  const remove = async (t: ModuleTester) => {
    await change('remove', t.user.id, `${nameOf(t.user)} is no longer a tester.`);
    setRemoving(null);
  };

  return (
    <>
      <Section>Testers</Section>
      <Text style={consoleStyles.muted}>{testersIntro(label, live)}</Text>
      {done ? <Note>{done}</Note> : null}
      {failure ? <ErrorBanner message={failure} /> : null}
      <AsyncBoundary loading={loading} error={error} hasData={!!testers} onRetry={reload} skeletonRows={2}>
        {testers ? (
          <>
            {canManage && adding ? (
              <Card>
                <Text style={styles.subtitle}>Add a tester</Text>
                <Text style={consoleStyles.muted}>They need a Ruxstar account. Staff and admins can already use it.</Text>
                <PeopleSearch autoFocus status="active" noteFor={(p) => testerBlock(p, testers)} onPick={(p) => void add(p)} />
                {busy ? <ActivityIndicator color={Brand.primarySoft} /> : null}
                <PrimaryButton label="Cancel" variant="outline" onPress={() => setAdding(false)} disabled={busy} />
              </Card>
            ) : canManage ? (
              <PrimaryButton
                label="Add a tester"
                variant="outline"
                onPress={() => {
                  setDone(null);
                  setFailure(null);
                  setAdding(true);
                }}
              />
            ) : null}
            {testers.length > FILTER_FROM ? (
              <InputField
                value={query}
                onChangeText={setQuery}
                placeholder="Filter by name or @username"
                accessibilityLabel="Filter testers"
                autoCapitalize="none"
                autoCorrect={false}
                accessory={<Ionicons name="search" size={18} color={Brand.textMuted} />}
              />
            ) : null}
            {testers.length === 0 ? (
              <Card>
                <Text style={consoleStyles.muted}>No testers yet. Only Ruxstar staff can use it while it&apos;s off.</Text>
              </Card>
            ) : shown.length === 0 ? (
              <Text style={consoleStyles.muted}>No tester matches that.</Text>
            ) : (
              <Card>
                {shown.map((t) => (
                  <Row
                    key={t.user.id}
                    name={t.user.name || t.user.username}
                    avatarUrl={t.user.avatarUrl}
                    title={t.user.name || 'No name'}
                    subtitle={`@${t.user.username} · added ${timeAgo(t.addedAt)}`}
                    right={canManage ? <TextLink muted label="Remove" onPress={() => setRemoving(t)} /> : null}
                  />
                ))}
              </Card>
            )}
          </>
        ) : null}
      </AsyncBoundary>
      <ConfirmSheet
        visible={!!removing}
        title={removing ? `Remove ${nameOf(removing.user)} from testers?` : ''}
        message={
          live
            ? `${label} is live, so nothing changes for them until it's switched off. What they booked or set up stays as it is.`
            : `They lose access to ${label} within a few seconds. What they booked or set up stays as it is.`
        }
        confirmLabel="Remove"
        loading={busy}
        onConfirm={() => removing && void remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  subtitle: { ...Typography.bodyStrong, color: Brand.text },
});
