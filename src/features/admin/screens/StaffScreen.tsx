import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { KeyedSelectField } from '@/components/ui/KeyedSelectField';
import { MultiChoiceChips } from '@/components/ui/MultiChoiceChips';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { titleCase } from '@/features/vendor/lib/pod';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { timeAgo } from '@/lib/time';
import { AdminService } from '@/services/admin-service';
import type { AccountRow, Permission, StaffGrant, StaffMember } from '@/types/admin';
import type { BusinessModule } from '@/types/business';
import { useAccess } from '../access';
import { PeopleSearch } from '../components/filters';
import { Card, Note, Row, Section, consoleStyles, errorText } from '../components/parts';
import { SENT, useSecondPerson } from '../components/SecondPerson';
import { MODULE_LABEL, PERMISSION_AREA } from '../labels';
import { matchesPerson } from '../lib/filters';

/** Lists longer than this get a filter box. */
const FILTER_FROM = 5;

const MODULES = (Object.entries(MODULE_LABEL) as [BusinessModule | 'delivery' | 'ledger', string][])
  .filter((entry): entry is [BusinessModule, string] => entry[0] !== 'delivery' && entry[0] !== 'ledger')
  .map(([key, label]) => ({ key, label }));
const cityList = (text: string) => [...new Set(text.split(',').map((c) => c.trim()).filter(Boolean))];
const ADMINS = { key: 'admins', label: 'Ruxstar admins' };

/** A title, who they report to, the permissions it carries by section, and the modules and cities it covers. Heads can give only what they have. */
function Grant({
  userId,
  before,
  staff,
  confirm,
  onCancel,
  onSave,
}: {
  userId: string;
  before: StaffMember | undefined;
  staff: StaffMember[];
  confirm: string;
  onCancel: () => void;
  onSave: (grant: StaffGrant) => Promise<void>;
}) {
  const access = useAccess();
  const catalog = access.catalog.filter((p) => access.admin || access.permissions.includes(p.key));
  const modules = MODULES.filter((m) => !access.onlyModules.length || access.onlyModules.includes(m.key));
  const [title, setTitle] = useState(before?.title ?? '');
  const [picked, setPicked] = useState<Set<Permission>>(new Set(before?.permissions));
  const [managerId, setManagerId] = useState(before?.manager?.id ?? ADMINS.key);
  const [leads, setLeads] = useState(before?.leads ?? false);
  const [limited, setLimited] = useState(!!before?.onlyModules.length);
  const [onlyModules, setOnlyModules] = useState<BusinessModule[]>(before?.onlyModules ?? []);
  const [cities, setCities] = useState((before?.onlyCities ?? []).map(titleCase).join(', '));
  const managers = [ADMINS, ...staff.filter((m) => m.status === 'active' && m.user.id !== userId).map((m) => ({ key: m.user.id, label: `${m.user.name || 'No name'} (@${m.user.username})` }))];
  const [busy, setBusy] = useState(false);
  const areas = [...new Set(catalog.map((p) => p.key.split('.')[0]!))];

  const toggle = (key: Permission, on: boolean) =>
    setPicked((set) => {
      const next = new Set(set);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const citiesError = cityList(cities).some((c) => c.length < 2) ? 'Enter city names, separated by commas' : undefined;
  const noModule = limited && onlyModules.length === 0;
  const valid = title.trim().length >= 2 && picked.size > 0 && !citiesError && !noModule;

  return (
    <View style={styles.grant}>
      <InputField label="Title" hint="What they do, for example Support lead" value={title} onChangeText={setTitle} maxLength={60} />
      {access.admin ? (
        <>
          <KeyedSelectField label="Reports to" value={managerId} options={managers} onChange={setManagerId} fallback={() => before?.manager?.name ?? ''} />
          <ToggleRow
            title="Department head"
            subtitle="Can add people to their own team and change them, with only the access they have themselves."
            value={leads}
            onValueChange={setLeads}
          />
        </>
      ) : null}
      {areas.map((area) => (
        <View key={area}>
          <Section>{PERMISSION_AREA[area] ?? area}</Section>
          {catalog
            .filter((p) => p.key.startsWith(`${area}.`))
            .map((p) => (
              <ToggleRow key={p.key} title={p.label} value={picked.has(p.key)} onValueChange={(on) => toggle(p.key, on)} />
            ))}
        </View>
      ))}
      <Section>Limits</Section>
      <ToggleRow
        title="Only some modules"
        subtitle="Off gives every module. On closes payouts, refunds, invoices, coupons and the audit log."
        value={limited}
        onValueChange={setLimited}
      />
      {limited ? <MultiChoiceChips options={modules} value={onlyModules} onChange={setOnlyModules} /> : null}
      <InputField
        label="Only these cities"
        value={cities}
        onChangeText={setCities}
        placeholder="All of India"
        hint="Separate with commas. Leave empty for all of India. People, payouts and settings have no city, so a city limit closes them."
        error={citiesError}
      />
      {picked.size === 0 ? <Text style={consoleStyles.muted}>Pick at least one permission.</Text> : null}
      {noModule ? <Text style={consoleStyles.muted}>Pick at least one module.</Text> : null}
      <PrimaryButton
        label={confirm}
        disabled={!valid}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          try {
            await onSave({
              title: title.trim(),
              permissions: access.catalog.map((p) => p.key).filter((k) => picked.has(k)),
              ...(access.admin ? { managerId: managerId === ADMINS.key ? null : managerId, leads } : {}),
              onlyModules: limited ? modules.map((m) => m.key).filter((k) => onlyModules.includes(k)) : [],
              onlyCities: cityList(cities),
            });
          } finally {
            setBusy(false);
          }
        }}
      />
      <PrimaryButton label="Cancel" variant="outline" onPress={onCancel} disabled={busy} />
    </View>
  );
}

/** Find the person to add. Admins and current staff show but can't be picked. */
function AddMember({ staff, onAdded, onSent, onCancel }: { staff: StaffMember[]; onAdded: (m: StaffMember) => void; onSent: () => void; onCancel: () => void }) {
  const token = useAuthToken();
  const [chosen, setChosen] = useState<AccountRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const second = useSecondPerson(onSent);
  const current = useMemo(() => new Set(staff.filter((m) => m.status === 'active').map((m) => m.user.id)), [staff]);

  if (chosen) {
    const before = staff.find((m) => m.user.id === chosen.id);
    return (
      <Card>
        <Row name={chosen.name || chosen.username} avatarUrl={chosen.avatarUrl} title={chosen.name || 'No name'} subtitle={`@${chosen.username}`} />
        {error ? <ErrorBanner message={error} /> : null}
        <Grant
          userId={chosen.id}
          before={before}
          staff={staff}
          confirm="Add to staff"
          onCancel={() => setChosen(null)}
          onSave={async (grant) => {
            setError(null);
            try {
              onAdded(await AdminService.saveStaff(token, chosen.id, grant, key.current));
              Feedback.success();
            } catch (err) {
              if (!keepIdempotencyKey(err)) key.current = newIdempotencyKey();
              if (second.needed(err, { kind: 'staff', target: chosen.id, change: grant })) return;
              Feedback.error();
              setError(errorText(err));
            }
          }}
        />
        {second.panel}
      </Card>
    );
  }

  return (
    <Card>
      <Text style={styles.subtitle}>Add a team member</Text>
      <Text style={consoleStyles.muted}>They need a Ruxstar account first.</Text>
      <PeopleSearch
        autoFocus
        status="active"
        noteFor={(u) => (u.roles.admin ? 'Admin' : current.has(u.id) ? 'Already staff' : null)}
        onPick={(u) => {
          setError(null);
          setChosen(u);
        }}
      />
      <PrimaryButton label="Cancel" variant="outline" onPress={onCancel} />
    </Card>
  );
}

function Member({ m, staff, onChanged }: { m: StaffMember; staff: StaffMember[]; onChanged: (m: StaffMember, message: string) => void }) {
  const token = useAuthToken();
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keys = useRef({ save: newIdempotencyKey(), remove: newIdempotencyKey() });
  const active = m.status === 'active';
  const name = m.user.name || 'They';
  const second = useSecondPerson(() => setOpen(false));
  const covers = [
    m.onlyModules.length ? m.onlyModules.map((k) => MODULE_LABEL[k]).join(', ') : null,
    m.onlyCities.length ? m.onlyCities.map(titleCase).join(', ') : null,
  ].filter(Boolean);

  return (
    <Card>
      <Row
        name={m.user.name || m.user.username}
        avatarUrl={m.user.avatarUrl}
        title={m.user.name || 'No name'}
        subtitle={`${m.title} · ${m.permissions.length === 1 ? '1 permission' : `${m.permissions.length} permissions`} · ${active ? `since ${timeAgo(m.grantedAt)}` : `removed ${timeAgo(m.updatedAt)}`}`}
        right={active ? m.leads ? <Badge label="Head" /> : null : <Badge label="Removed" />}
        onPress={() => setOpen(!open)}
      />
      {active && (m.manager || covers.length) ? (
        <Text style={consoleStyles.muted}>{[m.manager ? `Reports to ${m.manager.name}` : null, covers.length ? `Only ${covers.join(' in ')}` : null].filter(Boolean).join(' · ')}</Text>
      ) : null}
      {second.panel}
      {open ? (
        <>
          {error ? <ErrorBanner message={error} /> : null}
          <Grant
            userId={m.user.id}
            before={m}
            staff={staff}
            confirm={active ? 'Save changes' : 'Bring back'}
            onCancel={() => setOpen(false)}
            onSave={async (grant) => {
              setError(null);
              try {
                const done = await AdminService.saveStaff(token, m.user.id, grant, keys.current.save);
                keys.current.save = newIdempotencyKey();
                Feedback.success();
                setOpen(false);
                onChanged(done, active ? 'Saved.' : m.user.name ? `${m.user.name} is back on staff.` : 'Back on staff.');
              } catch (err) {
                if (!keepIdempotencyKey(err)) keys.current.save = newIdempotencyKey();
                if (second.needed(err, { kind: 'staff', target: m.user.id, change: grant })) return;
                Feedback.error();
                setError(errorText(err));
              }
            }}
          />
          {active ? (
            <View style={styles.remove}>
              <Text style={consoleStyles.muted}>They lose console access at once. Their account stays as it is.</Text>
              <PrimaryButton
                label="Remove from staff"
                variant="outline"
                loading={removing}
                onPress={async () => {
                  setRemoving(true);
                  setError(null);
                  try {
                    const done = await AdminService.removeStaff(token, m.user.id, keys.current.remove);
                    keys.current.remove = newIdempotencyKey();
                    Feedback.success();
                    setOpen(false);
                    onChanged(done, `${name} removed from staff.`);
                  } catch (err) {
                    Feedback.error();
                    setError(errorText(err));
                  } finally {
                    setRemoving(false);
                  }
                }}
              />
            </View>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

export function StaffScreen() {
  return (
    <ScreenContainer title="Ruxstar staff">
      <StaffList />
    </ScreenContainer>
  );
}

function StaffList() {
  const token = useAuthToken();
  const access = useAccess();
  // Finding someone to add needs the people list, which has no city.
  const canAdd = access.admin || (access.permissions.includes('users.view') && !access.onlyCities.length);
  const { data: staff, loading, error, reload, setData } = useAsyncResource(() => AdminService.staff(token));
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const shown = useMemo(() => (staff ?? []).filter((m) => matchesPerson(m.user, query)), [staff, query]);

  const put = (m: StaffMember) => {
    const rest = (staff ?? []).filter((x) => x.user.id !== m.user.id);
    setData(m.status === 'active' ? [m, ...rest] : [...rest, m]);
  };

  return (
    <>
      <Text style={consoleStyles.muted}>
        {access.admin
          ? 'Give team members only the sections they need. Admins have everything and are not listed.'
          : `The people in your team. You can give them only the access you have yourself.${canAdd ? '' : ' Ask an admin to add someone new.'}`}
      </Text>
      {done ? <Note>{done}</Note> : null}
      <AsyncBoundary loading={loading} error={error} hasData={!!staff} onRetry={reload}>
        {staff ? (
          <>
            {adding ? (
              <AddMember
                staff={staff}
                onCancel={() => setAdding(false)}
                onSent={() => {
                  setAdding(false);
                  setDone(SENT);
                }}
                onAdded={(m) => {
                  put(m);
                  setAdding(false);
                  setDone(`${m.user.name || 'They'} added to staff.`);
                }}
              />
            ) : canAdd ? (
              <PrimaryButton label="Add a team member" onPress={() => setAdding(true)} />
            ) : null}
            {staff.length > FILTER_FROM ? (
              <InputField
                value={query}
                onChangeText={setQuery}
                placeholder="Filter by name or @username"
                accessibilityLabel="Filter staff"
                autoCapitalize="none"
                autoCorrect={false}
                accessory={<Ionicons name="search" size={18} color={Brand.textMuted} />}
              />
            ) : null}
            {staff.length === 0 ? (
              <EmptyState icon="people-outline" title="No staff yet" message="Add someone to share the work." />
            ) : shown.length === 0 ? (
              <Text style={consoleStyles.muted}>Nobody on staff matches that.</Text>
            ) : (
              shown.map((m) => (
                <Member
                  key={m.user.id}
                  m={m}
                  staff={staff}
                  onChanged={(changed, message) => {
                    put(changed);
                    setDone(message);
                  }}
                />
              ))
            )}
          </>
        ) : null}
      </AsyncBoundary>
    </>
  );
}

const styles = StyleSheet.create({
  grant: { gap: Spacing.two, paddingTop: Spacing.two },
  remove: { gap: Spacing.two, paddingTop: Spacing.three, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Brand.border },
  subtitle: { ...Typography.bodyStrong, color: Brand.text },
});
