import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AsyncBoundary } from '@/components/ui/AsyncBoundary';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { InputField } from '@/components/ui/InputField';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { TextLink } from '@/components/ui/TextLink';
import { ToggleRow } from '@/components/ui/ToggleRow';
import { Brand, Spacing, Typography } from '@/constants/theme';
import { Notice, Section } from '@/features/coaching/components/Parts';
import { errorText } from '@/features/events/lib/messages';
import { pickSquarePhoto, toUploadJpeg } from '@/features/profile/lib/profile-photo';
import { useAsyncResource } from '@/hooks/use-async-resource';
import { useAuthToken } from '@/hooks/use-auth-token';
import { keepIdempotencyKey, newIdempotencyKey } from '@/lib/api-client';
import { Feedback } from '@/lib/haptics';
import { GroceryDeskService, VendorGroceryService } from '@/services/grocery-service';
import { StoreDeskService, VendorStoreService, vendorProductsApi } from '@/services/store-service';
import type { GroceryProductPatch, ProductStarter } from '@/types/grocery';
import type { ProductOption, ProductPatch, SellUnit, StoreModule, VendorProduct } from '@/types/store';
import { OptionsEditor } from '../components/OptionsEditor';
import { PacksEditor } from '../components/PacksEditor';
import { ProductAboutFields, StarterPicker, useStarters } from '../components/ProductAboutFields';
import { ProductPhotosField } from '../components/ProductPhotosField';
import { VariantTable } from '../components/VariantTable';
import { useDeskStore } from '../hooks/use-desk-store';
import { useGroceryCategories, useGroceryRules, useStoreRules } from '../hooks/use-store-rules';
import { aboutBody, aboutChanges, aboutProblem, aboutState, SELL_UNITS } from '../lib/about';
import { rememberedProduct } from '../lib/desk-products';
import { packRowsOf, packsChanged, packsOf, packsProblem, type PackRow } from '../lib/grocery-forms';
import { STORE_WORDS } from '../lib/module';
import { rowsOf, syncRows, tableChanged, tableProblem, variantsOf, type VariantRow } from '../lib/variants';

const PHOTO_SIDE = 1600;
const UNITS: { key: SellUnit | ''; label: string }[] = [{ key: '', label: 'The whole item' }, ...SELL_UNITS.map((u) => ({ key: u, label: `1 ${u}` }))];
const GST = [
  { key: '', label: 'Default' },
  { key: '0', label: '0%' },
  { key: '5', label: '5%' },
  { key: '12', label: '12%' },
  { key: '18', label: '18%' },
  { key: '28', label: '28%' },
] as const;
type Gst = (typeof GST)[number]['key'];

const gstOf = (bps: number | null | undefined): Gst => (bps === null || bps === undefined ? '' : (GST.find((g) => g.key !== '' && Number(g.key) * 100 === bps)?.key ?? ''));
const cleanOptions = (options: readonly ProductOption[]) => options.map((o) => ({ name: o.name.trim(), values: o.values }));

interface FormProps {
  storeId: string;
  product: VendorProduct | null;
  owner: boolean;
  module: StoreModule;
}

function Form({ storeId, product, owner, module }: FormProps) {
  const router = useRouter();
  const token = useAuthToken();
  const grocery = module === 'grocery';
  const vendor = vendorProductsApi(module);
  const rules = useStoreRules();
  const groceryRules = useGroceryRules(grocery);
  const categories = useGroceryCategories(grocery);
  const [category, setCategory] = useState(product?.grocery?.category ?? '');
  const [perishable, setPerishable] = useState(product?.grocery?.perishable ?? false);
  const [packs, setPacks] = useState<PackRow[]>(() => packRowsOf(product));
  const [saved, setSaved] = useState(product);
  const [title, setTitle] = useState(product?.title ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [hsn, setHsn] = useState(product?.hsn ?? '');
  const [gst, setGst] = useState<Gst>(gstOf(product?.gstRateBps));
  const [live, setLive] = useState(product ? product.status === 'live' : true);
  const [options, setOptions] = useState<ProductOption[]>(product?.options ?? []);
  const [rows, setRows] = useState<VariantRow[]>(() => (product ? rowsOf(product) : syncRows([], [])));
  const [photos, setPhotos] = useState<ImagePickerAsset[]>([]);
  const [about, setAbout] = useState(() => aboutState(product, grocery));
  const starters = useStarters(!product || about.food);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const createKey = useRef(newIdempotencyKey());
  const removed = saved?.status === 'removed';

  const changeOptions = (next: ProductOption[]) => {
    setOptions(next);
    setRows((now) => syncRows(next, now));
  };

  const clean = cleanOptions(options);
  const problem =
    title.trim().length < 2
      ? 'Give the product a name, at least 2 letters.'
      : hsn.trim() && !/^\d{4,8}$/.test(hsn.trim())
        ? 'The HSN code is 4 to 8 digits.'
        : !grocery
          ? tableProblem(clean, rows, rules)
          : !category
            ? 'Pick the aisle it goes in.'
            : packsProblem(packs, groceryRules.maxPacks);
  const stop = problem ?? aboutProblem(about);

  const photoChange = async (change: () => Promise<VendorProduct>) => {
    setBusy('photo');
    setFailure(null);
    try {
      setSaved(await change());
      Feedback.success();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };
  const addPhoto = async () => {
    const asset = await pickSquarePhoto();
    if (!asset) return;
    if (saved) await photoChange(async () => vendor.addPhoto(token, saved.id, await toUploadJpeg(asset, PHOTO_SIDE, 1)));
    else setPhotos((now) => [...now, asset]);
  };
  const mainPhoto = (photoId: string) => {
    if (saved) void photoChange(() => vendor.makeMain(token, saved.id, photoId));
    else setPhotos((now) => [...now.filter((p) => p.uri === photoId), ...now.filter((p) => p.uri !== photoId)]);
  };
  const dropPhoto = (photoId: string) => {
    if (saved) void photoChange(() => vendor.removeOne(token, saved.id, photoId));
    else setPhotos((now) => now.filter((p) => p.uri !== photoId));
  };
  /** The product is made; a photo that fails can be added again from its page. One at a time keeps their order. */
  const sendPhotos = async (productId: string) => {
    for (const photo of photos) await toUploadJpeg(photo, PHOTO_SIDE, 1).then((jpeg) => vendor.addPhoto(token, productId, jpeg)).catch(() => undefined);
  };
  const fill = (item: ProductStarter) => {
    setTitle(item.title);
    if (categories?.some((c) => c.key === item.category)) setCategory(item.category);
    setPerishable(item.perishable);
    setAbout((now) => ({ ...now, food: true, diet: item.diet, ingredients: item.ingredients }));
  };

  const save = async () => {
    setChecked(true);
    if (stop) {
      Feedback.error();
      return;
    }
    setBusy('save');
    setFailure(null);
    const words = {
      title: title.trim(),
      description: description.trim() || null,
      hsn: hsn.trim() || null,
      gstRateBps: gst === '' ? null : Number(gst) * 100,
      ...(removed ? {} : { status: live ? ('live' as const) : ('hidden' as const) }),
    };
    try {
      if (grocery) await saveGrocery(words);
      else if (!saved) {
        const made = await VendorStoreService.create(
          token,
          storeId,
          { ...words, ...aboutBody(about), ...(clean.length ? { options: clean } : {}), variants: variantsOf(rows) },
          { idempotencyKey: createKey.current },
        );
        await sendPhotos(made.id);
      } else {
        const patch: ProductPatch = {
          ...(words.title !== saved.title ? { title: words.title } : {}),
          ...(words.description !== saved.description ? { description: words.description } : {}),
          ...(words.hsn !== saved.hsn ? { hsn: words.hsn } : {}),
          ...(words.gstRateBps !== saved.gstRateBps ? { gstRateBps: words.gstRateBps } : {}),
          ...(words.status && words.status !== saved.status ? { status: words.status } : {}),
          ...aboutChanges(saved, about),
          ...(tableChanged(saved, clean, rows) ? { options: clean, variants: variantsOf(rows) } : {}),
        };
        if (Object.keys(patch).length) await (owner ? VendorStoreService.update(token, saved.id, patch) : StoreDeskService.update(token, saved.id, patch));
      }
      Feedback.success();
      router.back();
    } catch (err) {
      Feedback.error();
      setFailure(errorText(err));
      if (!saved && !keepIdempotencyKey(err)) createKey.current = newIdempotencyKey();
    } finally {
      setBusy(null);
    }
  };

  /** A grocery product goes to the grocery routes with its aisle, whether it's fresh, and its packs. */
  async function saveGrocery(words: Pick<GroceryProductPatch, 'title' | 'description' | 'hsn' | 'gstRateBps' | 'status'> & { title: string }) {
    if (!saved) {
      const made = await VendorGroceryService.create(token, storeId, { ...words, ...aboutBody(about), category, perishable, packs: packsOf(packs) }, { idempotencyKey: createKey.current });
      await sendPhotos(made.id);
      return;
    }
    const patch: GroceryProductPatch = {
      ...(words.title !== saved.title ? { title: words.title } : {}),
      ...(words.description !== saved.description ? { description: words.description } : {}),
      ...(words.hsn !== saved.hsn ? { hsn: words.hsn } : {}),
      ...(words.gstRateBps !== saved.gstRateBps ? { gstRateBps: words.gstRateBps } : {}),
      ...(words.status && words.status !== saved.status ? { status: words.status } : {}),
      ...aboutChanges(saved, about),
      ...(category !== saved.grocery?.category ? { category } : {}),
      ...(perishable !== (saved.grocery?.perishable ?? false) ? { perishable } : {}),
      ...(packsChanged(saved, packs) ? { packs: packsOf(packs) } : {}),
    };
    if (Object.keys(patch).length) await (owner ? VendorGroceryService.update(token, saved.id, patch) : GroceryDeskService.update(token, saved.id, patch));
  }

  const remove = async () => {
    if (!saved) return;
    setBusy('delete');
    try {
      await vendor.remove(token, saved.id);
      Feedback.success();
      setDeleting(false);
      router.back();
    } catch (err) {
      Feedback.error();
      setDeleting(false);
      setFailure(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const shownPhotos = saved ? (saved.photos ?? []) : photos.map((p) => ({ id: p.uri, url: p.uri }));
  const footer = <PrimaryButton label={saved ? 'Save changes' : 'Add product'} onPress={save} loading={busy === 'save'} disabled={!!busy} />;

  return (
    <ScreenContainer title={saved ? 'Edit product' : 'New product'} footer={footer}>
      {removed ? <Notice tone="error" text={`Ruxstar took this down${saved?.removal ? `: ${saved.removal.reason}` : ''}. It can’t go back on sale.`} /> : null}

      {owner ? <ProductPhotosField photos={shownPhotos} busy={busy === 'photo'} onAdd={() => void addPhoto()} onMain={mainPhoto} onRemove={dropPhoto} /> : null}
      {saved ? null : <StarterPicker lists={starters} onPick={fill} />}

      <InputField
        label="Name"
        value={title}
        onChangeText={setTitle}
        maxLength={120}
        placeholder={grocery ? 'Like Basmati rice' : 'Like Cotton kurta'}
        error={checked && title.trim().length < 2 ? 'Enter a name' : undefined}
      />
      <InputField
        label="Description (optional)"
        value={description}
        onChangeText={setDescription}
        maxLength={2000}
        multiline
        placeholder={grocery ? 'Brand, variety, how to store it' : 'Material, size guide, care'}
      />

      {grocery ? (
        <>
          <Section title="Aisle" />
          <View style={styles.bleed}>
            <ChoiceChips options={(categories ?? []).map((c) => ({ key: c.key, label: c.label }))} value={category} onChange={setCategory} />
          </View>
          <ToggleRow
            title="Fresh or perishable"
            subtitle={perishable ? 'Tagged Fresh. Customers can’t return it.' : 'Turn on for fruit, vegetables, dairy and anything that spoils.'}
            value={perishable}
            onValueChange={setPerishable}
          />

          <Section title="Packs" />
          <Text style={styles.small}>{`Each pack size has its own price and stock, up to ${groceryRules.maxPacks}. MRP is optional; when it’s higher, it shows struck through.`}</Text>
          <PacksEditor rows={packs} onChange={setPacks} maxPacks={groceryRules.maxPacks} />
        </>
      ) : (
        <>
          <Section title="Options" />
          <Text style={styles.small}>{`Sell it in sizes or colours? Add up to ${rules.maxOptions} options. Each mix gets its own price and stock.`}</Text>
          <OptionsEditor options={options} onChange={changeOptions} maxOptions={rules.maxOptions} maxValues={rules.maxValues} />

          <Section title={clean.length ? 'Prices and stock for each' : 'Price and stock'} />
          <Text style={styles.small}>Price is what customers pay. MRP is optional; when it’s higher, it shows struck through.</Text>
          <Text style={styles.label}>The price is for</Text>
          <View style={styles.bleed}>
            <ChoiceChips options={UNITS} value={about.unit ?? ''} onChange={(u) => setAbout((now) => ({ ...now, unit: u || null }))} />
          </View>
          <VariantTable rows={rows} onChange={setRows} hasOptions={clean.length > 0} />
        </>
      )}

      <ProductAboutFields value={about} onChange={setAbout} always={grocery} suggestions={starters?.ingredients ?? []} />

      <Section title="Tax" />
      {grocery ? <Text style={styles.small}>Left at default, invoices use the aisle’s HSN code and GST rate.</Text> : null}
      <InputField label="HSN code (optional)" value={hsn} onChangeText={(t) => setHsn(t.replace(/\D/g, '').slice(0, 8))} keyboardType="number-pad" placeholder="For GST invoices" />
      <Text style={styles.label}>GST rate</Text>
      <View style={styles.bleed}>
        <ChoiceChips options={GST} value={gst} onChange={setGst} />
      </View>

      {removed ? null : <ToggleRow title="On sale" subtitle={live ? 'Customers can buy it.' : 'Hidden from customers until you turn it on.'} value={live} onValueChange={setLive} />}

      {checked && stop ? <ErrorBanner message={stop} /> : null}
      {failure ? <ErrorBanner message={failure} /> : null}
      {saved && owner ? <TextLink label="Delete this product" muted onPress={() => setDeleting(true)} /> : null}

      <ConfirmSheet
        visible={deleting}
        title="Delete this product?"
        message={`It goes from your ${STORE_WORDS[module].place}. Orders already placed carry on.`}
        confirmLabel="Delete product"
        loading={busy === 'delete'}
        onConfirm={() => void remove()}
        onCancel={() => setDeleting(false)}
      />
    </ScreenContainer>
  );
}

/**
 * Adding or changing a product: photos, name, what it's made of, options and the variant table (or a grocery product's aisle, whether it's
 * fresh, and its packs), tax, and whether it's on sale.
 */
export function ProductFormScreen({ module = 'shop' }: { module?: StoreModule }) {
  const token = useAuthToken();
  const { id, product: productId } = useLocalSearchParams<{ id: string; product?: string }>();
  const desk = useDeskStore(id, module);
  const owner = !!desk.store?.owner;
  const fromList = productId ? rememberedProduct(productId) : undefined;
  const loaded = useAsyncResource(
    () => (productId && owner ? vendorProductsApi(module).get(token, productId) : Promise.resolve(null)),
    `${productId ?? 'new'}|${owner}`,
  );

  if (!desk.store) {
    return (
      <ScreenContainer title="Product">
        <AsyncBoundary loading={desk.loading} error={desk.error} hasData={false} onRetry={desk.reload} skeletonRows={4}>
          <EmptyState icon="lock-closed-outline" title={`Not your ${STORE_WORDS[module].place}`} message="Only the owner and their team can change its products." />
        </AsyncBoundary>
      </ScreenContainer>
    );
  }
  if (!productId) return <Form storeId={id} product={null} owner={owner} module={module} />;
  const product = owner ? loaded.data : fromList;
  if (product) return <Form key={product.id} storeId={id} product={product} owner={owner} module={module} />;
  return (
    <ScreenContainer title="Product">
      {owner ? (
        <AsyncBoundary loading={!loaded.error} error={loaded.error} hasData={false} onRetry={loaded.reload} skeletonRows={4}>
          {null}
        </AsyncBoundary>
      ) : (
        <EmptyState icon="pricetags-outline" title="Open it from the list" message="Go back to products and stock, then tap the product to change it." />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  small: { ...Typography.caption, color: Brand.textMuted },
  label: { ...Typography.bodyStrong, fontSize: 14, color: Brand.text },
  bleed: { marginHorizontal: -Spacing.three },
});
