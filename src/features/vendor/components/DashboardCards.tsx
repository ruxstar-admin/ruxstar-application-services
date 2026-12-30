import { useCallback, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { Badge } from '@/components/ui/Badge';
import { ListRow } from '@/components/ui/ListRow';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { notificationHref, notificationLink } from '@/features/social/lib/notification-target';
import { STORE_PATHS } from '@/features/store/lib/module';
import { moduleInfo } from '@/features/vendor/lib/business-modules';
import { dueText, highlightText, stockText, whenText } from '@/features/vendor/lib/dashboard';
import { SELLS, vendorOrderHref } from '@/features/vendor/lib/vendor-links';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { VendorDashboardService as Api } from '@/services/vendor-dashboard-service';
import type { Business } from '@/types/business';
import type { TodoItem } from '@/types/vendor-dashboard';
import { CountTile, CountTiles } from './CountTile';

const POLL_MS = 15_000;

interface Loaded<T> {
  data?: T;
  error?: unknown;
  reload: () => void;
}

/** A headed list. Nothing while it first loads or when it is empty; a failure says so instead of looking empty. */
function Section<T>({ title, loaded, children }: { title: string; loaded: Loaded<T>; children: (data: T) => ReactNode }) {
  const failed = !!loaded.error && !loaded.data;
  const body = loaded.data ? children(loaded.data) : null;
  if (!failed && !body) return null;
  return (
    <View style={styles.block}>
      <Text style={styles.section}>{title}</Text>
      {failed ? (
        <View style={styles.failed}>
          <Text style={styles.muted}>Could not load this.</Text>
          <TextLink label="Try again" onPress={loaded.reload} />
        </View>
      ) : (
        body
      )}
    </View>
  );
}

const List = ({ children }: { children: ReactNode }) => <View style={styles.list}>{children}</View>;

const TODO_ICON: Record<TodoItem['kind'], keyof typeof Ionicons.glyphMap> = {
  accept: 'receipt-outline',
  deliver: 'time-outline',
  return: 'return-down-back-outline',
  sending: 'alert-circle-outline',
  visit: 'calendar-outline',
  payout: 'wallet-outline',
};

function todoHref(t: TodoItem): Href {
  if (t.kind === 'payout' || !t.module) return '/(vendor)/(tabs)/payments';
  if (t.kind === 'visit') return { pathname: '/(customer)/hall-desk/[id]/visits', params: { id: t.listingId ?? '' } };
  return vendorOrderHref(t.module, t.id, t.listingId);
}

/** Everything on the dashboard that changes through the day, for one business or all of them. */
export function DashboardCards({ business, businesses }: { business?: string; businesses: Business[] }) {
  const router = useRouter();
  const token = useAuthToken();
  const [tick, setTick] = useState(0);
  const [visit, setVisit] = useState(0);
  const sells = businesses.some((b) => SELLS.includes(b.module));
  const counts = useAsyncResource(() => Api.counts(token, business), String(tick));
  const alerts = useAsyncResource(() => Api.alerts(token), String(tick));
  // The rest reload only when an order moved or there is news, or on coming back to the tab.
  const stamp = `${visit}:${counts.data?.new}:${counts.data?.active}:${alerts.data?.[0]?.id}`;
  const todo = useAsyncResource(() => Api.todo(token, business), stamp);
  const highlights = useAsyncResource(() => Api.highlights(token, business), stamp);
  const upcoming = useAsyncResource(() => Api.upcoming(token, business), stamp);
  const stock = useAsyncResource(() => Api.stock(token, business), stamp);

  useFocusEffect(
    useCallback(() => {
      setTick((n) => n + 1);
      setVisit((n) => n + 1);
      const timer = setInterval(() => AppState.currentState === 'active' && setTick((n) => n + 1), POLL_MS);
      return () => clearInterval(timer);
    }, []),
  );

  const unpriced = businesses.filter((b) => b.status === 'live' && b.pod?.unpriced.length);

  return (
    <>
      <Section title="Needs you now" loaded={todo}>
        {({ total, items }) =>
          items.length ? (
            <>
              <List>
                {items.slice(0, 5).map((t) => (
                  <ListRow
                    key={`${t.kind}:${t.id}`}
                    icon={TODO_ICON[t.kind]}
                    title={[t.title, t.business].filter(Boolean).join(' · ')}
                    subtitle={[t.next, dueText(t)].filter(Boolean).join(' · ')}
                    right={t.overdue ? <Badge label="Overdue" tone="error" /> : undefined}
                    onPress={() => router.push(todoHref(t))}
                  />
                ))}
              </List>
              {total > 5 ? <Text style={styles.muted}>{`And ${total - 5} more. Finish these to see the next ones.`}</Text> : null}
            </>
          ) : null
        }
      </Section>

      {sells ? (
        <Section title="Orders" loaded={counts}>
          {(c) => (
            <CountTiles>
              {(
                [
                  ['new', 'New', c.new],
                  ['active', 'In progress', c.active],
                ] as const
              ).map(([view, label, value]) => (
                <CountTile key={view} value={String(value)} label={label} onPress={() => router.navigate({ pathname: '/(vendor)/(tabs)/sales', params: { view } })} />
              ))}
            </CountTiles>
          )}
        </Section>
      ) : null}

      <Section title="At a glance" loaded={highlights}>
        {(list) =>
          list.length ? (
            <List>
              {list.map(({ module, lines }) => {
                const own = businesses.filter((b) => b.module === module);
                const info = moduleInfo(module);
                return (
                  <ListRow
                    key={module}
                    icon={info.icon}
                    title={own.length === 1 ? own[0]!.name : info.label}
                    subtitle={lines.map((l) => `${l.label}: ${highlightText(l)}`).join(' · ')}
                    onPress={() => (own.length === 1 ? router.push({ pathname: '/(vendor)/businesses/[id]', params: { id: own[0]!.id } }) : router.navigate('/(vendor)/(tabs)/shops'))}
                  />
                );
              })}
            </List>
          ) : null
        }
      </Section>

      <Section title="Coming up" loaded={upcoming}>
        {(list) =>
          list.length ? (
            <List>
              {list.slice(0, 5).map((u) => (
                <ListRow
                  key={`${u.id}:${u.startsAt}`}
                  icon="calendar-outline"
                  title={`${whenText(u.day, u.startsAt)} · ${u.title}`}
                  subtitle={[u.detail, u.business].filter(Boolean).join(' · ')}
                  onPress={() => router.push(vendorOrderHref(u.module, u.id, u.listingId))}
                />
              ))}
            </List>
          ) : businesses.some((b) => !SELLS.includes(b.module) && b.module !== 'gigs' && b.module !== 'gym') ? (
            <Text style={styles.muted}>Nothing booked for the next 14 days.</Text>
          ) : null
        }
      </Section>

      <Section title={business ? 'Latest news, all businesses' : 'Latest news'} loaded={alerts}>
        {(list) =>
          list.length ? (
            <View style={styles.list} accessibilityLiveRegion="polite">
              {list.map((n) => (
                <ListRow
                  key={n.id}
                  icon="notifications-outline"
                  title={n.title}
                  subtitle={n.body}
                  right={n.read ? undefined : <Badge label="New" tone="success" />}
                  onPress={() => router.push(notificationHref(notificationLink(n.link.screen, n.link.id)) ?? '/(customer)/notifications')}
                />
              ))}
            </View>
          ) : null
        }
      </Section>

      <Section title="Stock to refill" loaded={stock}>
        {(list) =>
          list.length ? (
            <List>
              {list.flatMap((s) =>
                (['out', 'low'] as const)
                  .filter((k) => s[k].count > 0)
                  .map((k) => (
                    <ListRow
                      key={`${s.business.id}:${k}`}
                      icon={k === 'out' ? 'alert-circle-outline' : 'cube-outline'}
                      title={`${s.business.name}: ${s[k].count} ${k === 'out' ? 'sold out' : 'running low'}`}
                      subtitle={stockText(s[k])}
                      onPress={() => router.push({ pathname: STORE_PATHS[s.module].deskProducts, params: { id: s.business.id, stock: k } })}
                    />
                  )),
              )}
            </List>
          ) : null
        }
      </Section>

      {unpriced.length ? (
        <View style={styles.block}>
          <Text style={styles.section}>Prices to set</Text>
          <List>
            {unpriced.map((b) => (
              <ListRow
                key={b.id}
                icon="pricetag-outline"
                title={b.name}
                subtitle={`${b.pod!.unpriced.length} of ${b.pod!.products.length} products need a price. Customers can't order them until then.`}
                onPress={() => router.push({ pathname: '/(vendor)/businesses/[id]/prices', params: { id: b.id } })}
              />
            ))}
          </List>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.two },
  section: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.two },
  list: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border, borderRadius: Radius.lg, paddingHorizontal: Spacing.three },
  failed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three },
  muted: { ...Typography.caption, color: Brand.textMuted },
});
