import { useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Typography } from '@/constants/theme';
import { useMyFreelancer } from '@/features/gigs/hooks/use-gigs';
import { useVendorBusinesses } from '@/features/vendor/hooks/use-vendor-businesses';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { dateKey } from '@/lib/dates';
import { Feedback } from '@/lib/haptics';
import { AdminService } from '@/services/admin-service';
import { CouponService } from '@/services/coupon-service';
import { TeamCouponService } from '@/services/team-service';
import { useSecondPerson } from '@/features/admin/components/SecondPerson';
import { CouponFields } from '../components/CouponFields';
import { couponShops, draftErrors, emptyDraft, newCouponOf } from '../lib/coupons';

const errorText = (err: unknown) =>
  err instanceof ApiError && err.status > 0 && err.kind !== 'server' ? err.message : 'Could not reach Ruxstar. Check your connection and try again.';
function Form({ who, shops, placeId, pick }: { who: 'ruxstar' | 'vendor' | 'team'; shops?: { id: string; name: string }[]; placeId?: string; pick?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const [draft, setDraft] = useState(() => ({ ...emptyDraft(), businessIds: shops?.length === 1 ? [shops[0]!.id] : (shops ?? []).filter((s) => s.id === pick).map((s) => s.id) }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef(new IdempotentAttempt());
  const second = useSecondPerson();
  const errors = draftErrors(draft, { creating: true, needsShops: who === 'vendor', needsModules: who === 'ruxstar', today: dateKey(new Date()) });
  const ready = Object.keys(errors).length === 0;

  const create = async () => {
    setBusy(true);
    setError(null);
    const body = newCouponOf(draft, who === 'vendor', who === 'ruxstar');
    const k = attempt.current.keyFor(body);
    try {
      await (who === 'ruxstar' ? AdminService.createCoupon(token, body, k) : who === 'team' ? TeamCouponService.create(token, placeId!, body, k) : CouponService.create(token, body, k));
      attempt.current.settle();
      Feedback.success();
      router.back();
    } catch (err) {
      attempt.current.settle(err);
      if (who === 'ruxstar' && second.needed(err, { kind: 'coupon', target: body.code, change: body })) return;
      Feedback.error();
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer
      title="New coupon"
      footer={
        <>
          {error ? <ErrorBanner message={error} /> : null}
          <PrimaryButton label="Make coupon" onPress={create} loading={busy} disabled={!ready} />
        </>
      }
    >
      <Text style={styles.muted}>
        {who === 'ruxstar'
          ? 'Ruxstar pays for the discount, at every business of the kinds you pick. Businesses still get their full share.'
          : who === 'team'
            ? 'It works at this shop only. The discount comes out of the shop’s share, and Ruxstar’s commission is on the price after it.'
            : 'You pay for the discount: it comes out of your share, and Ruxstar’s commission is on the price after it.'}
      </Text>
      <CouponFields draft={draft} onChange={setDraft} errors={errors} creating canMoveStart shops={shops} pickModules={who === 'ruxstar'} staff={who === 'ruxstar'} />
      {second.panel}
    </ScreenContainer>
  );
}

function VendorForm() {
  const router = useRouter();
  const { business: pick } = useLocalSearchParams<{ business?: string }>();
  const businesses = useVendorBusinesses();
  const shops = couponShops(businesses.data ?? []);
  if (businesses.data && !shops.length) {
    return (
      <ScreenContainer title="New coupon">
        <EmptyState
          icon="pricetag-outline"
          title="No business for coupons yet"
          message="Coupons work for every kind of business: print and local shops, groceries, events, coaching, sports, stays, salons, clinics, function halls, gyms and freelance work. Add a business first."
          actionLabel="Add a business"
          onAction={() => router.push('/(vendor)/businesses/new')}
        />
      </ScreenContainer>
    );
  }
  if (businesses.data) return <Form who="vendor" shops={shops} pick={pick} />;
  return (
    <ScreenContainer title="New coupon">
      <AsyncBoundary loading={businesses.loading} error={businesses.error} hasData={false} onRetry={businesses.reload} skeletonRows={5}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

function FreelanceForm() {
  const me = useMyFreelancer();
  if (me.data) return <Form who="vendor" shops={[{ id: me.data.businessId, name: me.data.name }]} />;
  return (
    <ScreenContainer title="New coupon">
      <AsyncBoundary loading={me.loading} error={me.error} hasData={false} onRetry={me.reload} skeletonRows={5}>
        {me.data === null ? <EmptyState icon="pricetag-outline" title="No freelancer profile" message="Start freelancing from Settings first." /> : null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

/** Making a coupon: Ruxstar's from the console, a vendor's for their own businesses, a freelancer's for their gigs, or one shop's from Work (`placeId`). */
export function NewCouponScreen({ who, placeId }: { who: 'ruxstar' | 'vendor' | 'freelance' | 'team'; placeId?: string }) {
  if (who === 'freelance') return <FreelanceForm />;
  return who === 'vendor' ? <VendorForm /> : who === 'team' ? <Form who="team" placeId={placeId} /> : <Form who="ruxstar" />;
}

const styles = StyleSheet.create({
  muted: { ...Typography.caption, color: Brand.textMuted },
});
