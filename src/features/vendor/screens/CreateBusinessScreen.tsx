import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Checkbox } from '@/components/ui/Checkbox';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { StepBar } from '@/components/ui/StepBar';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { PaymentTerms } from '@/features/pod/components/PaymentTerms';
import { vendorSummary, vendorTerms } from '@/features/pod/lib/terms';
import { BusinessProfileFields } from '@/features/vendor/components/BusinessProfileFields';
import { OptionCard } from '@/features/vendor/components/OptionCard';
import { checkProfile, EMPTY_PROFILE, locationOf, profileFieldOf, profileOf, type ProfileErrors, type ProfileValues } from '@/features/vendor/lib/business-form';
import { BUSINESS_MODULES, TYPE_ICONS } from '@/features/vendor/lib/business-modules';
import { addressNote, draftSaver, needLine, resumeDraft, SIGNUP_STEPS, type SignupDraft } from '@/features/vendor/lib/setup';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { BusinessService } from '@/services/business-service';
import { SignupService } from '@/services/signup-service';
import { ShopService } from '@/services/shop-service';
import type { Business, BusinessCatalog } from '@/types/business';

type Category = BusinessCatalog['categories'][number];

const closedNote = (c: Category) => (c.live ? 'Not taking new businesses right now' : 'Coming soon');

/**
 * Pick a category, then the kind of business, then its details. What you type is saved in your account, so you can finish
 * later on any device. It starts as a draft you set up and publish.
 */
function Signup({ data, saved, others, onStale }: { data: BusinessCatalog; saved: SignupDraft | null; others: Business[]; onStale: () => void }) {
  const router = useRouter();
  const token = useAuthToken();
  const [form, setForm] = useState<SignupDraft>(() => resumeDraft(saved, data.categories));
  // The latest of it for callbacks that finish later, such as finding your location.
  const latest = useRef(form);
  const [saver] = useState(() => draftSaver((body: SignupDraft) => SignupService.save(token, body)));
  const [resumed, setResumed] = useState(!!saved);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [copies, setCopies] = useState(0);
  const { module, type, values } = form;
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // One key per attempt to create, so a retry after a dropped connection can't make two.
  const attempt = useRef(newIdempotencyKey());
  const terms = useAsyncResource(() => ShopService.terms(token));
  const [agreed, setAgreed] = useState(false);
  const [fullTerms, setFullTerms] = useState(false);

  useEffect(() => () => void saver.flush().catch(() => undefined), [saver]);

  const edit = (patch: Partial<SignupDraft>) => {
    latest.current = { ...latest.current, ...patch };
    setForm(latest.current);
    saver.queue(latest.current);
  };

  const category = data.categories.find((c) => c.module === module) ?? null;
  const typeInfo = category?.types.find((t) => t.id === type) ?? null;

  const chooseCategory = (c: Category) => {
    Feedback.select();
    // Freelancers aren't made here: their profile starts under Freelancing.
    if (c.module === 'gigs') return router.push('/(customer)/freelance');
    // A category with one kind of business skips the type step. The details typed so far fit every category, so they stay.
    edit({ module: c.module, type: c.types.length === 1 ? c.types[0].id : null });
  };

  const change = (patch: Partial<ProfileValues>) => {
    edit({ values: { ...latest.current.values, ...patch } });
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
  };

  const messageOf = (err: unknown) => (err instanceof ApiError && err.kind !== 'network' ? err.message : 'Check your connection and try again.');

  const finishLater = async () => {
    setLeaving(true);
    setFailure(null);
    try {
      saver.queue(latest.current);
      await saver.flush();
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      setLeaving(false);
      setFailure(`Your details aren't saved yet. ${messageOf(err)}`);
    }
  };

  const startAgain = async () => {
    setLeaving(true);
    setFailure(null);
    try {
      await saver.stop();
      await SignupService.forget(token);
      latest.current = { module: null, type: null, values: EMPTY_PROFILE };
      setForm(latest.current);
      setErrors({});
      setAgreed(false);
      setResumed(false);
    } catch (err) {
      Feedback.error();
      setFailure(messageOf(err));
    } finally {
      saver.resume();
      setAsking(false);
      setLeaving(false);
    }
  };

  const back = () => edit(category && category.types.length > 1 && type ? { type: null } : { module: null, type: null });

  const create = async () => {
    if (!module || !type) return;
    const found = checkProfile(values);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return Feedback.error();
    setSaving(true);
    try {
      await saver.stop();
      const business = await BusinessService.create(
        token,
        { module, type, name: values.name.trim(), phone: values.phone, location: locationOf(values), description: values.description.trim() || null },
        attempt.current,
      );
      Feedback.success();
      router.replace({ pathname: '/(vendor)/businesses/[id]', params: { id: business.id } });
    } catch (err) {
      Feedback.error();
      saver.resume();
      saver.queue(latest.current);
      if (!keepIdempotencyKey(err)) attempt.current = newIdempotencyKey();
      const detail = err instanceof ApiError ? err.details.find((d) => d.path && profileFieldOf(d.path)) : undefined;
      const field = detail?.path ? profileFieldOf(detail.path) : undefined;
      if (detail && field) setErrors({ [field]: detail.message });
      else setFailure(err instanceof ApiError && err.kind !== 'network' ? err.message : 'Could not create it. Check your connection and try again.');
      if (err instanceof ApiError && (err.code === 'MODULE_OFF' || err.code === 'SIGNUPS_CLOSED')) {
        edit({ module: null, type: null });
        onStale();
      }
    } finally {
      setSaving(false);
    }
  };

  const step = !category ? 'category' : !typeInfo ? 'type' : 'profile';
  const needsTerms = module === 'pod';
  const need = needLine(values, needsTerms && !agreed ? ['agree to the payment terms'] : []);
  const copyFrom = !values.phone && !values.state ? others.find((b) => b.phone && b.location) : undefined;
  const steps = (
    <View style={styles.steps}>
      <View style={styles.step}>
        <PrimaryButton label="Back" variant="outline" disabled={saving || leaving} onPress={back} />
      </View>
      <View style={styles.step}>
        <PrimaryButton label="Finish later" variant="outline" loading={leaving} disabled={saving} onPress={finishLater} />
      </View>
    </View>
  );

  return (
    <ScreenContainer
      title={step === 'category' ? 'Add a business' : step === 'type' ? category!.label : 'Basic details'}
      footer={
        step === 'profile' ? (
          <PrimaryButton label="Save and continue" loading={saving} onPress={create} disabled={leaving || (needsTerms && (!terms.data || !agreed))} />
        ) : undefined
      }
    >
      <>
        <StepBar steps={SIGNUP_STEPS} at={step === 'profile' ? 1 : 0} />
        {resumed ? (
          <View style={styles.resumed}>
            <Text style={styles.hint}>We kept what you typed last time.</Text>
            <TextLink label="Start again" onPress={() => setAsking(true)} />
          </View>
        ) : null}
        {step === 'category' ? (
          <>
            <Text style={styles.intro}>Choose what your business does. Each business runs in one category.</Text>
            <Text style={styles.hint}>
              Do you do two things, like printing and a clothing shop? Add a business for each. You can reuse your phone number and address, and your
              verification and payout account cover all of them.
            </Text>
            <View style={styles.options}>
              {data.categories.map((c) => (
                <OptionCard
                  key={c.module}
                  icon={BUSINESS_MODULES[c.module].icon}
                  title={c.label}
                  subtitle={c.signupsOpen ? c.description : closedNote(c)}
                  badge={c.beta ? 'Beta' : undefined}
                  disabled={!c.signupsOpen}
                  onPress={() => chooseCategory(c)}
                />
              ))}
            </View>
          </>
        ) : null}

        {category && step === 'type' ? (
          <>
            <Text style={styles.intro}>What kind of business is it?</Text>
            <View style={styles.options}>
              {category.types.map((t) => (
                <OptionCard
                  key={t.id}
                  icon={TYPE_ICONS[t.id]}
                  title={t.label}
                  subtitle={t.description}
                  footnote={t.examples}
                  onPress={() => {
                    Feedback.select();
                    edit({ type: t.id });
                  }}
                />
              ))}
            </View>
            {steps}
          </>
        ) : null}

        {category && typeInfo && step === 'profile' ? (
          <>
            <View style={styles.chosen}>
              <View style={styles.chosenText}>
                {category.label !== typeInfo.label ? <Text style={styles.chosenLabel}>{category.label}</Text> : null}
                <Text style={styles.chosenType}>{typeInfo.label}</Text>
              </View>
              <TextLink label="Change" onPress={back} />
            </View>
            {copyFrom ? (
              <PrimaryButton
                label={`Use the phone and address of ${copyFrom.name}`}
                variant="outline"
                onPress={() => {
                  const { name: _name, description: _about, ...reused } = profileOf(copyFrom);
                  change(reused);
                  setCopies((n) => n + 1);
                }}
              />
            ) : null}
            <BusinessProfileFields
              key={copies}
              values={values}
              errors={errors}
              onChange={change}
              states={data.states}
              namePlaceholder={typeInfo.namePlaceholder}
              detailHint={typeInfo.detailHint}
              locationNote={addressNote(category.module)}
              onProblem={(found) => setErrors((e) => ({ ...e, ...found }))}
            />
            <Text style={styles.hint}>
              {module === 'events'
                ? 'You add a photo next and publish the business, then make events and sell tickets.'
                : module === 'coaching'
                  ? 'You add a photo next and publish the business, then make courses with batches and take enrolments.'
                  : module === 'turf'
                    ? 'You add a photo next and publish the business, then set up your grounds and courts and take slot bookings.'
                    : module === 'stays'
                      ? 'You add a photo next and publish the business, then set up your PG or hostel with its rooms and beds and take reservations.'
                      : module === 'shop'
                        ? 'You add a photo next and publish the business, then set delivery, pickup and returns, and add products with their sizes, colours and stock.'
                        : module === 'grocery'
                          ? 'You add a photo next and publish the business, then set delivery slots, pickup and returns, and add products by aisle with their pack sizes and stock.'
                          : module === 'salon'
                            ? 'You add a photo next and publish the business, then set up your salon with its stylists and services and take appointments.'
                            : module === 'clinic'
                              ? 'You add a photo next and publish the business, then set up your clinic with its doctors and consultations and take appointments.'
                              : module === 'halls'
                                ? 'You add a photo next and publish the business, then set up your venue with its halls, sessions, packages and add-ons and take bookings.'
                                : module === 'gym'
                                  ? 'You add a photo next and publish the business, then set up your gym with its hours, facilities, trainers and plans and take members.'
                                  : `You add photos${module === 'pod' ? ', products and prices' : ''} next, then publish it.`}
            </Text>
            {needsTerms ? (
              <View style={styles.terms}>
                <Text style={styles.termsTitle}>Payment terms</Text>
                {terms.data ? (
                  <>
                    <View style={styles.summary}>
                      {vendorSummary(terms.data).map((row) => (
                        <View key={row.label} style={styles.summaryRow}>
                          <Text style={styles.summaryLabel}>{row.label}</Text>
                          <Text style={styles.summaryValue}>{row.value}</Text>
                        </View>
                      ))}
                    </View>
                    <TextLink label={fullTerms ? 'Hide the full terms' : 'Read the full terms'} onPress={() => setFullTerms((on) => !on)} />
                    {fullTerms ? <PaymentTerms terms={vendorTerms(terms.data)} /> : null}
                    <Checkbox checked={agreed} onChange={setAgreed} accessibilityLabel="I agree to these payment terms">
                      <Text style={styles.agree}>I agree to these payment terms</Text>
                    </Checkbox>
                  </>
                ) : terms.error ? (
                  <>
                    <ErrorBanner message="Could not load the payment terms. Check your connection." />
                    <PrimaryButton label="Try again" variant="outline" onPress={terms.reload} />
                  </>
                ) : (
                  <ActivityIndicator color={Brand.primarySoft} />
                )}
              </View>
            ) : null}
            <Text style={styles.hint}>{need ?? "This saves it as a draft. Customers can't see it until you publish it."}</Text>
            {steps}
          </>
        ) : null}
        {failure ? <ErrorBanner message={failure} /> : null}
        <ConfirmSheet
          visible={asking}
          title="Start again?"
          message="What you typed will be removed."
          confirmLabel="Start again"
          loading={leaving}
          onConfirm={startAgain}
          onCancel={() => setAsking(false)}
        />
      </>
    </ScreenContainer>
  );
}

/** Opens where you left it, once the categories and anything saved are here. */
export function CreateBusinessScreen() {
  const token = useAuthToken();
  const { data, loading, error, reload } = useAsyncResource(async () => {
    const [catalog, saved, others] = await Promise.all([BusinessService.catalog(token), SignupService.get(token), BusinessService.list(token)]);
    return { catalog, saved, others };
  });
  if (data) return <Signup data={data.catalog} saved={data.saved} others={data.others} onStale={reload} />;
  return (
    <ScreenContainer title="Add a business">
      <AsyncBoundary loading={loading} error={error} hasData={false} onRetry={reload} skeletonRows={4}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  intro: { ...Typography.body, color: Brand.textMuted, marginBottom: Spacing.two },
  options: { gap: Spacing.two, marginBottom: Spacing.two },
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.surface,
    marginBottom: Spacing.two,
  },
  summary: { gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.three },
  summaryLabel: { ...Typography.caption, color: Brand.textMuted, flexShrink: 1 },
  summaryValue: { ...Typography.caption, color: Brand.text, fontWeight: '600', textAlign: 'right', maxWidth: '60%' },
  chosenText: { flex: 1, gap: 2 },
  chosenLabel: { ...Typography.caption, color: Brand.textMuted },
  chosenType: { ...Typography.bodyStrong, color: Brand.text },
  steps: { flexDirection: 'row', gap: Spacing.two },
  step: { flex: 1 },
  resumed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two, marginBottom: Spacing.two },
  hint: { ...Typography.caption, color: Brand.textFaint },
  terms: { gap: Spacing.three, marginTop: Spacing.three },
  termsTitle: { ...Typography.bodyStrong, color: Brand.text },
  agree: { ...Typography.body, color: Brand.text },
});
