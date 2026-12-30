import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { deskCan } from '@/features/turf/lib/turf';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { withActionKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { appointmentDeskOf } from '@/services/appointment-service';
import type { ApptModule, DeskQueue, QueueRules } from '@/types/appointments';
import { useLive } from '../components/Tokens';
import { WORDS } from '../lib/appointments';
import { actionsOf, headText, nextOf, rulesProblem } from '../lib/queue';

type Run = (name: string, body: unknown, action: (options: { idempotencyKey: string }) => Promise<unknown>) => Promise<boolean>;
const digits = (text: string) => text.replace(/\D/g, '');

function Queue({ module, queue, can, busy, run }: { module: ApptModule; queue: DeskQueue['queues'][number]; can: boolean; busy: string | null; run: Run }) {
  const token = useAuthToken();
  const api = appointmentDeskOf(module);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [note, setNote] = useState('');
  const staffId = queue.staff.id;
  const current = queue.tokens.find((t) => t.status === 'called') ?? null;
  const next = nextOf(queue.tokens);
  const badPhone = phone !== '' && !/^[6-9]\d{9}$/.test(phone);

  const add = async () => {
    const body = { staffId, name: name.trim(), ...(phone ? { phone } : {}), ...(urgent ? { urgent } : {}) };
    if (await run(`walk:${staffId}`, body, (options) => api.walkIn(token, body, options))) {
      setName('');
      setPhone('');
      setUrgent(false);
    }
  };
  const pause = async (paused: string | null) => {
    const body = { staffId, paused };
    if (await run(`pause:${staffId}`, body, (options) => api.pause(token, body, options))) setNote('');
  };
  return (
    <>
      <Section title={queue.staff.name} />
      <Text style={styles.small}>{headText(queue)}</Text>
      {queue.paused ? <Notice tone="warning" text={`On hold: ${queue.paused}`} /> : null}
      {can ? (
        <PrimaryButton
          label={next ? `Call token ${next.number}` : current ? `Finish token ${current.number}` : 'Nobody is waiting'}
          loading={busy === `next:${staffId}`}
          disabled={busy !== null || (!next && !current)}
          onPress={() => {
            const body = { staffId, current: current?.id ?? null };
            void run(`next:${staffId}`, body, (options) => api.next(token, body, options));
          }}
        />
      ) : null}
      {queue.tokens
        .filter((t) => t.status !== 'done')
        .map((t) => (
          <View key={t.id} style={styles.card}>
            <View style={styles.line}>
              <Text style={styles.name}>{`${t.number}. ${t.name}`}</Text>
              {t.status === 'called' ? (
                <Badge label="With you now" tone="success" />
              ) : t.status === 'skipped' ? (
                <Badge label="Skipped" tone="warning" />
              ) : t.urgent ? (
                <Badge label="Urgent" tone="warning" />
              ) : null}
            </View>
            <Text style={styles.small}>{t.online ? 'Took a token online' : 'Walk-in'}</Text>
            {t.phone ? <TextLink label={`Call ${t.phone}`} onPress={() => Linking.openURL(`tel:${t.phone}`)} /> : null}
            {can ? (
              <View style={styles.line}>
                {actionsOf(t).map((a) => (
                  <TextLink
                    key={a.action}
                    label={a.label}
                    onPress={() => busy === null && void run(`${a.action}:${t.id}`, { id: t.id, action: a.action }, (options) => api.tokenAction(token, t.id, a.action, options))}
                  />
                ))}
              </View>
            ) : null}
          </View>
        ))}
      {can ? (
        <>
          <InputField label="Add a walk-in: name" value={name} maxLength={80} onChangeText={setName} />
          <InputField
            label="Phone (optional)"
            keyboardType="number-pad"
            value={phone}
            maxLength={10}
            onChangeText={(text) => setPhone(digits(text))}
            error={badPhone ? 'Enter a 10-digit mobile number.' : undefined}
          />
          <ToggleRow title="Urgent" subtitle="See them before everyone waiting" value={urgent} onValueChange={setUrgent} />
          <PrimaryButton label="Add walk-in" variant="outline" loading={busy === `walk:${staffId}`} disabled={!name.trim() || badPhone || busy !== null} onPress={() => void add()} />
          {queue.paused ? (
            <PrimaryButton label="Carry on" variant="outline" disabled={busy !== null} onPress={() => void pause(null)} />
          ) : (
            <>
              <InputField label="Late or on a break? Tell people waiting" value={note} maxLength={80} placeholder="Like “Back at 5 pm”" onChangeText={setNote} />
              <PrimaryButton label="Put on hold" variant="outline" disabled={note.trim().length < 2 || busy !== null} onPress={() => void pause(note.trim())} />
            </>
          )}
        </>
      ) : null}
    </>
  );
}

function Rules({ rules, busy, onSave }: { rules: QueueRules; busy: boolean; onSave: (rules: QueueRules) => void }) {
  const [online, setOnline] = useState(rules.online);
  const [perDay, setPerDay] = useState(String(rules.perDay));
  const [minutes, setMinutes] = useState(String(rules.minutes));
  const problem = rulesProblem(Number(perDay), Number(minutes));
  return (
    <>
      <Section title="Token settings" />
      <ToggleRow title="Customers can take a token on Ruxstar" value={online} onValueChange={setOnline} />
      <InputField label="Online tokens a day, for each person" keyboardType="number-pad" value={perDay} maxLength={3} onChangeText={(t) => setPerDay(digits(t))} />
      <InputField label="Minutes for each customer, about" keyboardType="number-pad" value={minutes} maxLength={3} onChangeText={(t) => setMinutes(digits(t))} />
      {problem ? <Notice tone="error" text={problem} /> : null}
      <PrimaryButton label="Save" variant="outline" loading={busy} disabled={problem !== null} onPress={() => onSave({ online, perDay: Number(perDay), minutes: Number(minutes) })} />
      <Text style={styles.small}>Tokens are free on Ruxstar. Customers pay you directly.</Text>
    </>
  );
}

/** Today's token queues at the desk: call next, skip, walk-ins, breaks and the token settings. Same as the website. */
export function DeskQueueScreen({ module }: { module: ApptModule }) {
  const router = useRouter();
  const token = useAuthToken();
  const words = WORDS[module];
  const { id } = useLocalSearchParams<{ id: string }>();
  const places = useAsyncResource(() => appointmentDeskOf(module).places(token), `${module}-desk`);
  const place = places.data?.find((p) => p.id === id);
  const { data, loading, error, reload } = useAsyncResource(() => appointmentDeskOf(module).queue(token, id), `${module}-queue|${id}`);
  useLive(reload);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const run: Run = async (name, body, action) => {
    setBusy(name);
    setFailure(null);
    try {
      await withActionKey(`${module}-${name}`, body, (idempotencyKey) => action({ idempotencyKey }));
      Feedback.success();
      return true;
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
      return false;
    } finally {
      setBusy(null);
      reload();
    }
  };

  return (
    <ScreenContainer title="Today’s token queue">
      {data ? (
        <>
          <PrimaryButton
            label="Open the waiting room screen"
            variant="outline"
            onPress={() => router.push({ pathname: '/(customer)/appointments/[module]/queue/[id]', params: { module, id } })}
          />
          <Text style={styles.small}>The waiting room screen shows token numbers only, never names.</Text>
          {failure ? <Notice tone="error" text={failure} /> : null}
          {data.queues.length === 0 ? <EmptyState icon="people-outline" title={`No ${words.staffs} yet`} message={`Add a ${words.staff} to start a queue.`} /> : null}
          {data.queues.map((q) => (
            <Queue key={q.staff.id} module={module} queue={q} can={!!place && deskCan(place, `${module}.arrivals`)} busy={busy} run={run} />
          ))}
          {place && deskCan(place, `${module}.block`) ? (
            <Rules
              key={JSON.stringify(data.rules)}
              rules={data.rules}
              busy={busy === 'rules'}
              onSave={(rules) => void run('rules', { id, rules }, (options) => appointmentDeskOf(module).setQueue(token, id, rules, options))}
            />
          ) : null}
        </>
      ) : (
        <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={4}>
          {null}
        </AsyncBoundary>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.one, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.three },
  name: { ...Typography.bodyStrong, fontSize: 16, color: Brand.text, flexShrink: 1 },
  small: { ...Typography.caption, color: Brand.textMuted },
});
