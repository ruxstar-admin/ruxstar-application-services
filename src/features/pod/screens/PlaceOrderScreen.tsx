import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { TextLink } from '@/components/ui/TextLink';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { CheckoutCoupons } from '@/features/coupons/components/CheckoutCoupons';
import { AddressFields, addressErrors, contactErrors, usePrefilledAddress } from '@/features/pod/components/AddressFields';
import { CourierChoices } from '@/features/pod/components/CourierChoices';
import { cleanAddress } from '@/features/pod/lib/address';
import { OrderPriceList } from '@/features/pod/components/OrderPriceList';
import { PaymentTerms } from '@/features/pod/components/PaymentTerms';
import { checkoutReturn, customSizeHint, customSizeOf, fileLine, isCustomSize, pagesLine, pickedPages, requiredOption, SIZE_UNITS, sizeError, type SizeText } from '@/features/pod/lib/order';
import { DesignChoice } from '@/features/pod/components/DesignCheck';
import { designLine, designUrl } from '@/features/pod/lib/print-design';
import { customerTerms } from '@/features/pod/lib/terms';
import { byGroup, pickupLine, readyLine } from '@/features/pod/lib/shop';
import { money, OPTION_LABELS, titleCase } from '@/features/vendor/lib/pod';
import { keepTyped, numberError } from '@/lib/numbers';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { IdempotentAttempt } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { Feedback } from '@/lib/haptics';
import { OrderService } from '@/services/order-service';
import { ShopService } from '@/services/shop-service';
import type { DesignLink, PrintDesign, PrintFile, Quote } from '@/types/order';
import type { Shop, ShopProduct } from '@/types/shop';

const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_FILES = 10;
const MAX_QUANTITY = 10_000;
const MAX_PAGES = 5_000;
const QUOTE_DELAY_MS = 350;

const messageOf = (err: unknown) =>
  err instanceof ApiError && (err.kind === 'network' || err.kind === 'timeout')
    ? 'Check your connection and try again.'
    : err instanceof Error
      ? err.message
      : 'Something went wrong. Try again.';

/** Binding starts at "None"; paper size at A4. Everything else is the customer's call. */
function defaultsFor(product: ShopProduct): Record<string, string> {
  const picked: Record<string, string> = {};
  for (const { option, values } of product.options) {
    if (values.includes('None')) picked[option] = 'None';
    else if (option === 'paperSize' && values.includes('A4')) picked[option] = 'A4';
  }
  return picked;
}

const colourFor = (product: ShopProduct): 'bw' | 'color' | undefined =>
  product.pricing !== 'per_page' ? undefined : product.bw ? 'bw' : product.color ? 'color' : undefined;

function deliversTo(shop: Shop, city: string) {
  const name = city.trim().toLowerCase();
  return !name || shop.deliversEverywhere || shop.cities.includes(name) || shop.city.toLowerCase() === name;
}

function OptionPicker({
  product,
  option,
  values,
  value,
  onChange,
  invalid,
}: {
  product: ShopProduct;
  option: string;
  values: string[];
  value: string;
  onChange: (v: string) => void;
  /** Pay was tapped without choosing this required option. */
  invalid?: boolean;
}) {
  const required = option === requiredOption(product);
  const extra = (v: string) => product.extras.find((x) => x.option === option && x.value === v)?.price;
  const choices = [
    ...(required || values.includes('None') ? [] : [{ key: '', label: option === 'doubleSided' ? 'Single-sided' : 'Any' }]),
    ...values.map((v) => ({ key: v, label: extra(v) ? `${v} +${money(extra(v)!)} a ${product.pricing === 'per_page' ? 'page' : 'piece'}` : v })),
  ];
  return (
    <View style={styles.option}>
      <Text style={[styles.label, invalid && styles.invalid]}>
        {OPTION_LABELS[option] ?? option}
        {required ? <Text style={invalid ? styles.invalidSmall : styles.faint}>{invalid ? ' · choose one' : ' · required'}</Text> : null}
      </Text>
      <View style={styles.bleed}>
        <ChoiceChips options={choices} value={value} onChange={onChange} secondary />
      </View>
    </View>
  );
}

function OrderForm({ shop, initialProduct }: { shop: Shop; initialProduct?: string }) {
  const router = useRouter();
  const token = useAuthToken();
  const [productId, setProductId] = useState(() => (shop.catalog.find((p) => p.id === initialProduct) ?? shop.catalog[0]!).id);
  const product = shop.catalog.find((p) => p.id === productId)!;
  const perPage = product.pricing === 'per_page';
  const [options, setOptions] = useState(() => defaultsFor(product));
  const [colour, setColour] = useState(() => colourFor(product));
  const [quantity, setQuantity] = useState(() => String(perPage ? 1 : product.minQuantity));
  const [pageText, setPageText] = useState('1');
  const [sizeText, setSizeText] = useState<SizeText>({ width: '', height: '', unit: 'cm' });
  const [files, setFiles] = useState<PrintFile[]>([]);
  const [ranges, setRanges] = useState<Record<string, string>>({});
  /** The confirmed page design of a file, by its id. A book is ordered as the files made from it. */
  const [designs, setDesigns] = useState<Record<string, PrintDesign>>({});
  /** The design page last opened. Its result is read when the customer comes back to the app. */
  const [designing, setDesigning] = useState<{ fileId: string; link: DesignLink } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [address, setAddress] = usePrefilledAddress(token, shop.city);
  const [method, setMethod] = useState<'delivery' | 'pickup'>('delivery');
  const pickup = method === 'pickup' ? shop.pickup : null;
  const [note, setNote] = useState('');
  const [showDesign, setShowDesign] = useState(false);
  const [couponCode, setCouponCode] = useState<string | null>(null);
  /** Null is the recommended one. */
  const [courierId, setCourierId] = useState<number | null>(null);
  /** Goes up when the price has to be asked again for the same choices. */
  const [asked, setAsked] = useState(0);
  const [priced, setPriced] = useState<{ key: string; quote: Quote | null; error: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  /** Set once Pay is tapped with something missing; from then on, what's missing shows in red. */
  const [checked, setChecked] = useState(false);
  const attempt = useRef(new IdempotentAttempt());
  const terms = useAsyncResource(() => ShopService.terms(token));

  const quantityError = numberError(quantity, 'whole', { min: 1, max: MAX_QUANTITY });
  const qty = quantityError ? 0 : Number(quantity);
  const fileIds = files.flatMap((f) => (perPage && designs[f.id] ? designs[f.id].files.map((made) => made.id) : [f.id]));
  // The pages typed for each PDF stay as typed, so fixing one file never clears another.
  const canPick = (f: PrintFile) => perPage && f.pages > 1 && !f.locked && !designs[f.id];
  const canDesign = (f: PrintFile) => perPage && f.contentType === 'application/pdf' && !f.locked;
  const rangeError = files.some((f) => canPick(f) && pickedPages(ranges[f.id] ?? '', f.pages).error);
  const pageRanges = files.filter((f) => canPick(f) && ranges[f.id]?.trim()).map((f) => ({ fileId: f.id, pages: ranges[f.id].trim() }));
  const askPages = perPage && !files.length;
  const pagesError = askPages ? numberError(pageText, 'whole', { min: 1, max: MAX_PAGES }) : undefined;
  const pages = askPages && !pagesError ? Number(pageText) : undefined;
  const needs = requiredOption(product);
  const missing = product.options.some((o) => o.option === needs) && !options[needs];
  const custom = isCustomSize(options[needs]);
  const customSize = custom ? customSizeOf(sizeText) : undefined;
  const sizeMissing = custom && !customSize;

  // Only a per-km fee depends on where it goes; then the address counts once it can be found on the map.
  const byDistance = !pickup && shop.deliveryFee.perKm > 0;
  const findable = !!address.point || (/^[1-9]\d{5}$/.test(address.pincode) && address.line.trim().length >= 5);
  const gate = address.landmark?.trim();
  const drop = byDistance && findable ? { line: address.line.trim(), city: address.city.trim(), pincode: address.pincode, ...(gate ? { landmark: gate } : {}), point: address.point ?? null } : undefined;
  // Outside the Ruxstar area some products go by a courier company the customer picks; the pincode is enough to ask.
  const byCourier = !pickup && !!product.byCourier;
  const goesTo = drop ?? (byCourier && /^[1-9]\d{5}$/.test(address.pincode) ? { city: address.city.trim() || undefined, pincode: address.pincode } : undefined);
  const courier = byCourier ? courierId : undefined;
  const choiceKey = JSON.stringify([token, productId, options, customSize, colour, qty, fileIds, pageRanges, pages, couponCode, goesTo, method, courier, asked]);
  const priceable = !rangeError && !missing && !sizeMissing && !pagesError && qty >= 1 && !(perPage && !colour);
  const current = priceable && priced?.key === choiceKey ? priced : null;
  const quote = current?.quote ?? null;
  const quoteError = current?.error ?? null;
  /** The offers stay on screen while a new price loads, so the list doesn't jump. */
  const offers = priceable ? (priced?.quote?.offers ?? null) : null;
  const couriers = priceable && byCourier && goesTo && !quoteError ? (priced?.quote?.couriers ?? null) : null;
  useEffect(() => {
    if (!priceable) return;
    let live = true;
    const timer = setTimeout(() => {
      OrderService.quote(token, { shopId: shop.id, product: productId, options, customSize, colour, quantity: qty, fileIds, pageRanges, pages, couponCode: couponCode ?? undefined, address: goesTo, method, courier })
        .then((q) => live && setPriced({ key: choiceKey, quote: q, error: null }))
        .catch((err) => live && setPriced({ key: choiceKey, quote: null, error: messageOf(err) }));
    }, QUOTE_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // choiceKey covers every input to the quote.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choiceKey, token]);

  const pick = (id: ShopProduct['id']) => {
    const next = shop.catalog.find((p) => p.id === id)!;
    setProductId(id);
    setOptions(defaultsFor(next));
    setColour(colourFor(next));
    setQuantity(String(next.pricing === 'per_page' ? 1 : next.minQuantity));
  };

  const addFile = async () => {
    setError(null);
    const result = await DocumentPicker.getDocumentAsync({ type: FILE_TYPES, copyToCacheDirectory: true, multiple: false });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.size && asset.size > MAX_FILE_BYTES) {
      setError('Files can be up to 25 MB. Compress it or split it and try again.');
      return;
    }
    setUploading(true);
    try {
      const file = await OrderService.upload(token, { uri: asset.uri, name: asset.name, mimeType: asset.mimeType });
      setFiles((now) => [...now, file]);
      Feedback.success();
    } catch (err) {
      setError(messageOf(err));
      Feedback.error();
    } finally {
      setUploading(false);
    }
  };

  const preview = async (file: PrintFile) => {
    try {
      const { url } = await OrderService.preview(token, file.id, pageRanges.find((r) => r.fileId === file.id)?.pages);
      await WebBrowser.openBrowserAsync(url);
    } catch (err) {
      setError(messageOf(err));
    }
  };

  const openDesign = async (file: PrintFile) => {
    setError(null);
    try {
      const link = await OrderService.designLink(token, file.id);
      setDesigning({ fileId: file.id, link });
      await WebBrowser.openBrowserAsync(designUrl(link.url, { shopId: shop.id, options, copies: Math.max(1, qty), pageRange: ranges[file.id] }));
      // Android answers as soon as the page opens and iOS when it closes, so this is read again on coming back.
      await readDesign(file.id, link);
    } catch (err) {
      setError(messageOf(err));
    }
  };
  const readDesign = async (fileId: string, link: DesignLink) => {
    const { design } = await OrderService.design(token, fileId, link);
    if (!design) return;
    setDesigns((now) => ({ ...now, [fileId]: design }));
    const book = design.book;
    if (book) {
      setOptions((now) => {
        const next: Record<string, string> = { ...now, binding: book.binding };
        if (book.doubleSided) next.doubleSided = 'Double-sided';
        else delete next.doubleSided;
        return next;
      });
    }
  };
  const readLatest = useRef(readDesign);
  useEffect(() => {
    readLatest.current = readDesign;
  });
  useEffect(() => {
    if (!designing) return;
    const back = AppState.addEventListener('change', (state) => {
      if (state === 'active') readLatest.current(designing.fileId, designing.link).catch((err) => setError(messageOf(err)));
    });
    return () => back.remove();
  }, [designing]);

  const cityOk = deliversTo(shop, address.city);
  const fieldErrors = pickup ? contactErrors(address) : addressErrors(address);
  const addressOk = Object.keys(fieldErrors).length === 0 && (!!pickup || cityOk);
  const filled = files.length > 0 && !rangeError && !missing && !sizeMissing && qty >= 1 && !(perPage && !colour) && addressOk;
  const ready = !!quote && filled && shop.open && !uploading;

  const place = async () => {
    if (!filled) {
      setChecked(true);
      Feedback.error();
      return;
    }
    if (!ready) {
      if (quoteError) setError(quoteError);
      return;
    }
    setPlacing(true);
    setError(null);
    const picked = quote.couriers?.find((c) => c.id === quote.courier);
    const body = {
      shopId: shop.id,
      product: productId,
      options,
      customSize,
      colour,
      quantity: qty,
      fileIds,
      pageRanges,
      ...(pickup ? { method, contact: { name: address.name.trim(), phone: address.phone } } : { address: cleanAddress(address) }),
      note: note.trim() || undefined,
      designCheck: (!perPage && showDesign) || undefined,
      couponCode: quote?.coupon?.code,
      courier: picked && { id: picked.id, charge: picked.charge, due: picked.due },
      returnTo: checkoutReturn(),
    };
    try {
      const { order } = await OrderService.place(token, body, { idempotencyKey: attempt.current.keyFor(body) });
      attempt.current.settle();
      Feedback.success();
      router.replace({ pathname: '/(customer)/pod/order/[id]', params: { id: order.id, pay: '1' } });
    } catch (err) {
      // An order that timed out may have been placed; trying again with the same key returns it instead of placing it twice.
      attempt.current.settle(err);
      if (err instanceof ApiError && err.code === 'COUPON_INVALID') {
        setCouponCode(null);
        setError(`${err.message} We took the coupon off. Check the new total and place the order again.`);
      } else {
        if (picked && err instanceof ApiError && err.code === 'CONFLICT') setAsked((n) => n + 1);
        setError(messageOf(err));
      }
      Feedback.error();
    } finally {
      setPlacing(false);
    }
  };

  const hint = !files.length
    ? 'Add the file to print'
    : rangeError
      ? 'Check the pages to print'
    : missing
      ? `Choose a ${needs === 'size' ? 'size' : 'paper size'}`
      : sizeMissing
        ? 'Enter the width and height'
      : !addressOk
        ? pickup ? 'Fill in who will collect it' : 'Fill in the delivery address'
        : null;

  return (
    <ScreenContainer
      title="Place order"
      footer={
        <>
          {error ? <ErrorBanner message={error} /> : checked && !filled ? <ErrorBanner message="Fill in the fields marked in red to pay." /> : null}
          <View style={styles.bar}>
            <View style={styles.flex}>
              {quote ? (
                <Text style={styles.total}>{money(quote.total)}</Text>
              ) : priceable && !quoteError ? (
                <ActivityIndicator color={Brand.primarySoft} style={styles.totalLoading} accessibilityLabel="Working out the price" />
              ) : (
                <Text style={styles.total}>—</Text>
              )}
              <Text style={styles.faint}>{!shop.open ? 'This shop is closed right now' : (hint ?? readyLine(quote?.turnaroundDays ?? product.turnaroundDays))}</Text>
            </View>
            <View style={styles.payButton}>
              <PrimaryButton label="Pay" onPress={place} loading={placing} disabled={!shop.open || uploading || (filled && !quote && !quoteError)} />
            </View>
          </View>
        </>
      }
    >
      <Text style={styles.shop}>{shop.name}</Text>

      <Text style={styles.overline}>What to print</Text>
      {byGroup(shop.catalog).map((group) => (
        <View key={group.heading} style={styles.option}>
          <Text style={styles.label}>{group.heading}</Text>
          <View style={styles.bleed}>
            <ChoiceChips options={group.products.map((p) => ({ key: p.id, label: p.label }))} value={productId} onChange={pick} />
          </View>
        </View>
      ))}

      {product.options.map(({ option, values }) => (
        <OptionPicker
          key={`${productId}-${option}`}
          product={product}
          option={option}
          values={values}
          value={options[option] ?? ''}
          invalid={checked && option === needs && missing}
          onChange={(v) =>
            setOptions((now) => {
              const next = { ...now };
              if (v) next[option] = v;
              else delete next[option];
              return next;
            })
          }
        />
      ))}

      {custom ? (
        <View style={styles.option}>
          <Text style={styles.label}>Custom size</Text>
          <View style={styles.bleed}>
            <ChoiceChips secondary value={sizeText.unit} onChange={(unit) => setSizeText((now) => ({ ...now, unit }))} options={SIZE_UNITS.map((u) => ({ key: u, label: u }))} />
          </View>
          <View style={styles.pair}>
            {(['width', 'height'] as const).map((side) => (
              <View key={side} style={styles.flex}>
                <InputField
                  label={`${side === 'width' ? 'Width' : 'Height'} (${sizeText.unit})`}
                  value={sizeText[side]}
                  onChangeText={(t) => setSizeText((now) => ({ ...now, [side]: keepTyped(t, 7) }))}
                  keyboardType="decimal-pad"
                  error={checked || sizeText[side] ? sizeError(sizeText[side]) : undefined}
                />
              </View>
            ))}
          </View>
          <Text style={styles.faint}>{customSizeHint(productId)}</Text>
        </View>
      ) : null}

      {perPage ? (
        <View style={styles.option}>
          <Text style={[styles.label, checked && !colour && styles.invalid]}>
            Print in
            {checked && !colour ? <Text style={styles.invalidSmall}> · choose one</Text> : null}
          </Text>
          <View style={styles.bleed}>
            <ChoiceChips
              secondary
              value={colour ?? ''}
              onChange={(v) => setColour(v as 'bw' | 'color')}
              options={[
                ...(product.bw ? [{ key: 'bw', label: `Black & white · ${money(product.bw)} a page` }] : []),
                ...(product.color ? [{ key: 'color', label: `Colour · ${money(product.color)} a page` }] : []),
              ]}
            />
          </View>
        </View>
      ) : null}

      {askPages ? (
        <InputField
          label="Pages in your file"
          value={pageText}
          onChangeText={(t) => setPageText(keepTyped(t, 8))}
          keyboardType="number-pad"
          error={pagesError}
          hint="For the estimate. We count the pages when you add your file."
        />
      ) : null}

      <InputField
        label={perPage ? 'Copies' : 'Quantity'}
        value={quantity}
        onChangeText={(t) => setQuantity(keepTyped(t, 8))}
        keyboardType="decimal-pad"
        error={quantityError}
        hint={perPage && quote ? pagesLine(quote.pages, qty) : product.minQuantity > 1 ? `Minimum ${product.minQuantity}${perPage ? ' pages' : ''}` : perPage ? 'Every page of your files, this many times' : undefined}
      />

      <Text style={styles.overline}>Your files</Text>
      {files.map((file) => {
        const range = ranges[file.id] ?? '';
        const picked = pickedPages(range, file.pages);
        return (
          <View key={file.id} style={styles.option}>
            <View style={styles.file}>
              <Ionicons name={file.contentType === 'application/pdf' ? 'document-text-outline' : 'image-outline'} size={22} color={Brand.primarySoft} />
              <View style={styles.flex}>
                <Text style={styles.fileName} numberOfLines={1}>
                  {file.name}
                </Text>
                <Text style={styles.faint}>{fileLine(file)}</Text>
              </View>
              <TextLink label="Preview" onPress={() => (canPick(file) && picked.error ? undefined : void preview(file))} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${file.name}`}
                hitSlop={10}
                onPress={() => {
                  Feedback.tap();
                  setFiles((now) => now.filter((f) => f.id !== file.id));
                }}
              >
                <Ionicons name="close" size={20} color={Brand.textMuted} />
              </Pressable>
            </View>
            {canPick(file) ? (
              <InputField
                label={`Pages to print from ${file.name}`}
                value={range}
                onChangeText={(t) => setRanges((now) => ({ ...now, [file.id]: keepTyped(t, 200) }))}
                placeholder={`All ${file.pages} pages, or type 1-3, 5`}
                keyboardType="numbers-and-punctuation"
                error={picked.error}
                hint={range.trim() ? `${picked.count} of ${file.pages} pages` : 'Leave it empty to print every page'}
              />
            ) : null}
            {canDesign(file) ? (
              <View style={[styles.card, styles.option]}>
                <Text style={styles.label}>{designs[file.id] ? 'Your pages are set' : 'Colour for some pages only, or a book cover?'}</Text>
                <Text style={styles.small}>{designs[file.id] ? designLine(designs[file.id]) : 'Choose colour or black & white for each page, add a cover and see a preview.'}</Text>
                <PrimaryButton variant="outline" label={designs[file.id] ? 'Change pages and colours' : 'Choose pages and colours'} onPress={() => void openDesign(file)} />
              </View>
            ) : null}
            {perPage && file.locked ? <Text style={styles.faint}>This PDF is locked with a password, so every page will be printed.</Text> : null}
          </View>
        );
      })}
      {files.length < MAX_FILES ? (
        <Pressable accessibilityRole="button" onPress={addFile} disabled={uploading} style={[styles.addFile, checked && !files.length && styles.addFileInvalid]}>
          {uploading ? <ActivityIndicator color={Brand.primarySoft} /> : <Ionicons name="cloud-upload-outline" size={22} color={checked && !files.length ? Brand.error : Brand.primarySoft} />}
          <View style={styles.flex}>
            <Text style={styles.fileName}>{uploading ? 'Uploading…' : files.length ? 'Add another file' : 'Add a file'}</Text>
            <Text style={checked && !files.length ? styles.invalidSmall : styles.faint}>
              {checked && !files.length
                ? 'Add the file you want printed.'
                : 'PDF, JPG or PNG, up to 25 MB. Only this shop can open it.'}
            </Text>
          </View>
        </Pressable>
      ) : null}

      {terms.data ? (
        <Text style={styles.faint}>{`The shop can open your files for ${terms.data.shopFilesHours} hours after delivery, and you can for ${terms.data.filesDays} days. Then they're deleted, or soon after an order is cancelled. A file you upload and don't order is deleted after 24 hours.`}</Text>
      ) : null}

      {shop.pickup ? (
        <>
          <Text style={styles.overline}>Delivery or pickup</Text>
          <View style={styles.bleed}>
            <ChoiceChips
              value={method}
              onChange={setMethod}
              options={[
                { key: 'delivery', label: 'Delivery' },
                { key: 'pickup', label: 'Pickup' },
              ]}
            />
          </View>
          {pickup ? (
            <View style={styles.card}>
              <Text style={styles.label}>{`Collect from ${shop.name}`}</Text>
              <Text style={styles.small}>{pickupLine(pickup)}</Text>
              <Text style={styles.small}>{`${readyLine(quote?.turnaroundDays ?? product.turnaroundDays)}. We'll tell you when to collect it.`}</Text>
              <Text style={styles.faint}>No delivery charge.</Text>
            </View>
          ) : null}
        </>
      ) : null}

      <Text style={styles.overline}>{pickup ? 'Who will collect it' : 'Deliver to'}</Text>
      <AddressFields
        address={address}
        contactOnly={!!pickup}
        onChange={setAddress}
        errors={checked ? fieldErrors : {}}
        cityError={cityOk ? undefined : `${shop.name} delivers to ${shop.cities.map(titleCase).join(', ') || shop.city} only`}
      />
      <InputField label="Note for the shop" value={note} onChangeText={setNote} maxLength={500} multiline showCount placeholder="Optional: colours, placement, deadline…" />
      {!perPage ? <DesignChoice value={showDesign} onChange={setShowDesign} /> : null}

      {couriers?.length ? <CourierChoices couriers={couriers} value={quote?.courier ?? courierId} onChange={setCourierId} /> : null}

      {priceable ? (
        <>
          <Text style={styles.overline}>Offers</Text>
          <CheckoutCoupons
            offers={offers}
            applied={quote?.coupon ?? null}
            discount={quote?.discount ?? 0}
            problem={quote?.couponProblem ?? null}
            onApply={setCouponCode}
            onRemove={() => setCouponCode(null)}
          />
        </>
      ) : null}

      <Text style={styles.overline}>Price</Text>
      <View style={styles.card}>
        {quote ? (
          <OrderPriceList price={pickup ? { ...quote, deliveryKnown: undefined } : quote} pricing={product.pricing} />
        ) : (
          <Text style={quoteError ? styles.error : styles.faint}>{quoteError ?? (missing ? `Choose a ${needs === 'size' ? 'size' : 'paper size'} to see the price.` : rangeError ? 'Check the pages to print to see the price.' : pagesError ? 'Enter the number of pages to see the price.' : sizeMissing ? 'Enter the width and height to see the price.' : 'Working out the price…')}</Text>
        )}
      </View>

      {terms.data ? (
        <>
          <Text style={styles.overline}>Before you pay</Text>
          <PaymentTerms terms={customerTerms(terms.data)} />
          <Text style={styles.faint}>By paying, you agree to these.</Text>
        </>
      ) : null}
    </ScreenContainer>
  );
}

/** Ordering from a print shop: what to print, the file, where to deliver, then payment on Cashfree. */
export function PlaceOrderScreen() {
  const router = useRouter();
  const token = useAuthToken();
  const { shopId, product } = useLocalSearchParams<{ shopId: string; product?: string }>();
  const viewer = token ?? '';
  const [attempt, setAttempt] = useState(0);
  const key = `${viewer}:${shopId}:${attempt}`;
  const [loaded, setLoaded] = useState<{ key: string; shop: Shop } | null>(null);
  const [failed, setFailed] = useState<{ key: string; error: unknown } | null>(null);
  const shop = loaded && loaded.key === key ? loaded.shop : null;
  const loadError = failed && failed.key === key ? failed.error : null;
  const loading = !shop && !loadError;

  useEffect(() => {
    let live = true;
    ShopService.get(token, shopId).then(
      (next) => live && setLoaded({ key, shop: next }),
      (err) => live && setFailed({ key, error: err }),
    );
    return () => {
      live = false;
    };
  }, [token, shopId, key]);

  if (shop?.yours) {
    return (
      <ScreenContainer title="Place order">
        <EmptyState icon="storefront-outline" title="This is your shop" message="You can't order from your own print shop." actionLabel="Back to the shop" onAction={() => router.back()} />
      </ScreenContainer>
    );
  }
  if (shop?.catalog.length) return <OrderForm shop={shop} initialProduct={product} />;
  if (shop) {
    return (
      <ScreenContainer title="Place order">
        <EmptyState icon="pricetags-outline" title="Nothing to order yet" message="This shop has not priced anything yet." actionLabel="Back to the shop" onAction={() => router.back()} />
      </ScreenContainer>
    );
  }
  return (
    <ScreenContainer title="Place order">
      <AsyncBoundary loading={loading} error={loadError} hasData={false} onRetry={() => setAttempt((n) => n + 1)} skeletonRows={5}>
        {null}
      </AsyncBoundary>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shop: { ...Typography.title, color: Brand.text, marginBottom: Spacing.one },
  overline: { ...Typography.overline, color: Brand.textMuted, marginTop: Spacing.three },
  label: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text },
  small: { ...Typography.caption, color: Brand.textMuted },
  faint: { ...Typography.caption, fontSize: 12, color: Brand.textFaint },
  error: { ...Typography.caption, color: Brand.error },
  invalid: { color: Brand.error },
  invalidSmall: { ...Typography.caption, fontSize: 12, color: Brand.error },
  option: { gap: Spacing.two, marginTop: Spacing.one },
  pair: { flexDirection: 'row', gap: Spacing.three },
  /** Chips scroll edge to edge past the screen padding. */
  bleed: { marginHorizontal: -Spacing.three },
  file: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  fileName: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text },
  addFile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Brand.primary,
  },
  addFileInvalid: { borderColor: Brand.error },
  card: { padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  total: { ...Typography.title, color: Brand.text },
  totalLoading: { alignSelf: 'flex-start', height: 32 },
  payButton: { width: 150 },
});
