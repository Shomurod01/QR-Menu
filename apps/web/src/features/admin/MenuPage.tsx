import {
  LOCALES,
  type CategoryDto,
  type CategoryInput,
  type Locale,
  type MenuItemDto,
  type MenuItemInput,
} from '@qr-menu/shared';
import { ImagePlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { artUrl, DishImage, hashSeed } from '@/components/domain';

const DISH_EMOJI = [
  ...'🥗🍅🥒🫒🥬🍲🥣🍜🍝🥟🫕🍛🍚🥘🍢🍖🍗🥩🍔🌯🫓🥙🍕🍟🍳🍞🍤🐟🍵☕🫖🥤🧃🥛🍹🧋🍯🍰🎂🧁🍨🍦🍮🍪🍩🥧🍫🍉🍇',
];
import { Badge } from '@/components/ui/Badge';
import { Button, IconButton } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { EmptyState, PageLoader, Segmented } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useMoney } from '@/hooks/useRestaurant';
import { LOCALE_LABELS, useLocalized, useT } from '@/i18n';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useErrorMessage } from '@/lib/errors';
import { toast } from 'sonner';
import { PageHeader } from './AdminLayout';
import { useAdminMenu, useAdminMutation } from './api';

const TAGS = ['bestseller', 'spicy', 'vegetarian', 'vegan'] as const;

/** Menu management (section 7.5): dishes, prices, photos, stop-list. */
export function MenuPage() {
  const t = useT();
  const loc = useLocalized();
  const money = useMoney();
  const { data: categories, isLoading } = useAdminMenu();
  const [activeCat, setActiveCat] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [editingItem, setEditingItem] = useState<MenuItemDto | 'new' | null>(null);
  const [editingCat, setEditingCat] = useState<CategoryDto | 'new' | null>(null);

  const toggle = useAdminMutation(
    (v: { id: string; available: boolean }) =>
      api.patch(`/admin/menu-items/${v.id}/availability`, { available: v.available }),
    ['menu'],
  );

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (categories ?? [])
      .filter((c) => activeCat === 'all' || c.id === activeCat)
      .flatMap((c) =>
        c.items.map((i) => ({ ...i, emoji: i.emoji ?? c.icon, categoryName: loc(c.name) })),
      )
      .filter((i) => !q || [i.name.uz, i.name.ru, i.name.en].join(' ').toLowerCase().includes(q));
  }, [categories, activeCat, query, loc]);

  const soldOut = (categories ?? []).flatMap((c) => c.items).filter((i) => !i.available).length;

  if (isLoading || !categories) return <PageLoader />;

  return (
    <>
      <PageHeader
        title={t('admin.menu.title')}
        subtitle={
          soldOut > 0 ? t('admin.menu.soldOutCount', { n: soldOut }) : t('admin.menu.subtitle')
        }
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Plus className="size-4" />}
              onClick={() => setEditingCat('new')}
            >
              {t('admin.menu.newCategory')}
            </Button>
            <Button
              variant="brand"
              icon={<Plus className="size-4" />}
              onClick={() => setEditingItem('new')}
            >
              {t('admin.menu.newItem')}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <Card className="h-fit p-2">
          <button
            type="button"
            onClick={() => setActiveCat('all')}
            className={cn(
              'flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold',
              activeCat === 'all' ? 'bg-brand-600 text-white' : 'hover:bg-paper',
            )}
          >
            {t('admin.menu.allCategories')}
            <span className="text-xs opacity-60 tabular">
              {categories.reduce((s, c) => s + c.items.length, 0)}
            </span>
          </button>
          {categories.map((c) => (
            <div
              key={c.id}
              className={cn(
                'group flex items-center rounded-xl',
                activeCat === c.id ? 'bg-brand-600 text-white' : 'hover:bg-paper',
                !c.active && 'opacity-50',
              )}
            >
              <button
                type="button"
                onClick={() => setActiveCat(c.id)}
                className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold"
              >
                <span>{c.icon}</span>
                <span className="truncate">{loc(c.name)}</span>
                <span className="ml-auto text-xs opacity-60 tabular">{c.items.length}</span>
              </button>
              <IconButton
                label={t('common.edit')}
                className="mr-1 size-8 opacity-0 group-hover:opacity-100 focus:opacity-100"
                onClick={() => setEditingCat(c)}
              >
                <Pencil className="size-3.5" />
              </IconButton>
            </div>
          ))}
        </Card>

        <div>
          <label className="relative mb-4 block max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('guest.menu.search')}
              className="pl-10"
            />
          </label>
          {items.length === 0 ? (
            <EmptyState icon="🍽️" title={t('admin.menu.empty')} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((i) => (
                <Card key={i.id} className={cn('flex gap-3 p-3', !i.available && 'bg-paper')}>
                  <DishImage
                    src={i.imageUrl}
                    alt={loc(i.name)}
                    emoji={i.emoji}
                    seed={hashSeed(i.id)}
                    className={cn('size-20', !i.available && 'grayscale')}
                    rounded="rounded-xl"
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="truncate font-bold">{loc(i.name)}</p>
                    <p className="truncate text-xs text-muted">
                      {i.categoryName} · {i.portion || '—'}
                    </p>
                    <p className="mt-1 font-extrabold tabular">{money(i.price)}</p>
                    <div className="mt-auto flex items-center gap-2 pt-2">
                      <Switch
                        checked={i.available}
                        onChange={(v) => toggle.mutate({ id: i.id, available: v })}
                        label={t('admin.menu.available')}
                      />
                      <span
                        className={cn(
                          'text-xs font-semibold',
                          i.available ? 'text-emerald-700' : 'text-rose-700',
                        )}
                      >
                        {i.available ? t('admin.menu.inStock') : t('guest.menu.soldOut')}
                      </span>
                      <IconButton
                        label={t('common.edit')}
                        className="ml-auto size-8"
                        onClick={() => setEditingItem(i)}
                      >
                        <Pencil className="size-4" />
                      </IconButton>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {editingItem && (
        <ItemEditor
          item={editingItem === 'new' ? null : editingItem}
          categories={categories}
          defaultCategory={activeCat !== 'all' ? activeCat : categories[0]?.id}
          onClose={() => setEditingItem(null)}
        />
      )}
      {editingCat && (
        <CategoryEditor
          category={editingCat === 'new' ? null : editingCat}
          onClose={() => setEditingCat(null)}
        />
      )}
    </>
  );
}

function LocaleTabs({ value, onChange }: { value: Locale; onChange: (l: Locale) => void }) {
  return (
    <Segmented
      size="sm"
      value={value}
      onChange={onChange}
      options={LOCALES.map((l) => ({ value: l, label: LOCALE_LABELS[l].short }))}
    />
  );
}

function ItemEditor({
  item,
  categories,
  defaultCategory,
  onClose,
}: {
  item: MenuItemDto | null;
  categories: CategoryDto[];
  defaultCategory?: string;
  onClose: () => void;
}) {
  const t = useT();
  const loc = useLocalized();
  const errorMessage = useErrorMessage();
  const [lang, setLang] = useState<Locale>('uz');
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState<MenuItemInput>(() => ({
    categoryId: item?.categoryId ?? defaultCategory ?? '',
    name: item?.name ?? { uz: '', ru: '', en: '' },
    description: item?.description ?? { uz: '', ru: '', en: '' },
    ingredients: item?.ingredients ?? { uz: '', ru: '', en: '' },
    price: item?.price ?? 0,
    portion: item?.portion ?? '',
    prepMinutes: item?.prepMinutes ?? 10,
    imageUrl: item?.imageUrl ?? null,
    emoji: item?.emoji ?? null,
    tags: item?.tags ?? [],
    available: item?.available ?? true,
    active: true,
    sortOrder: item?.sortOrder ?? 0,
  }));
  const save = useAdminMutation(
    (body: MenuItemInput) =>
      item ? api.put(`/admin/menu-items/${item.id}`, body) : api.post('/admin/menu-items', body),
    ['menu'],
    t('common.saved'),
  );
  const remove = useAdminMutation(
    () => api.del(`/admin/menu-items/${item!.id}`),
    ['menu'],
    t('common.deleted'),
  );

  const setText = (field: 'name' | 'description' | 'ingredients', v: string) =>
    setForm((f) => ({ ...f, [field]: { ...f[field], [lang]: v } }));

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const { url } = await api.upload<{ url: string }>('/admin/uploads', file);
      setForm((f) => ({ ...f, imageUrl: url }));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(form, { onSuccess: onClose });
  };

  const emoji = form.emoji || (categories.find((c) => c.id === form.categoryId)?.icon ?? '🍽️');

  return (
    <Sheet
      open
      onClose={onClose}
      side="right"
      title={item ? t('admin.menu.editItem') : t('admin.menu.newItem')}
      footer={
        <div className="flex gap-2">
          {item && (
            <Button
              variant="ghost"
              className="text-rose-700"
              icon={<Trash2 className="size-4" />}
              loading={remove.isPending}
              onClick={() => remove.mutate(undefined, { onSuccess: onClose })}
            >
              {t('common.delete')}
            </Button>
          )}
          <Button className="ml-auto" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="item-form" variant="brand" loading={save.isPending}>
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <form id="item-form" onSubmit={submit} className="space-y-5">
        <div className="flex items-center gap-4">
          <DishImage
            src={form.imageUrl}
            alt=""
            emoji={emoji}
            seed={item ? hashSeed(item.id) : 0}
            className="size-24"
            rounded="rounded-2xl"
          />
          <div className="space-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold hover:bg-paper">
              <ImagePlus className="size-4" />
              {uploading ? t('common.uploading') : t('admin.menu.uploadPhoto')}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
              />
            </label>
            {form.imageUrl && (
              <button
                type="button"
                className="block text-xs font-semibold text-muted hover:text-rose-700"
                onClick={() => setForm((f) => ({ ...f, imageUrl: null }))}
              >
                {t('admin.menu.removePhoto')}
              </button>
            )}
            <p className="text-xs text-muted">{t('admin.menu.photoHint')}</p>
          </div>
        </div>

        {!form.imageUrl && (
          <div>
            <p className="text-sm font-bold">{t('admin.menu.illustration')}</p>
            <div className="scrollbar-none mt-2 flex gap-1.5 overflow-x-auto pb-1">
              {DISH_EMOJI.map((e) => (
                <button
                  key={e}
                  type="button"
                  aria-pressed={form.emoji === e}
                  onClick={() => setForm((f) => ({ ...f, emoji: f.emoji === e ? null : e }))}
                  className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-xl border transition',
                    form.emoji === e
                      ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/30'
                      : 'border-line bg-surface hover:bg-paper',
                  )}
                >
                  <img src={artUrl(e) ?? ''} alt={e} className="size-8" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <p className="text-sm font-bold">{t('admin.menu.texts')}</p>
          <LocaleTabs value={lang} onChange={setLang} />
        </div>
        <Field label={`${t('admin.menu.name')} (${LOCALE_LABELS[lang].short})`}>
          {(id) => (
            <Input
              id={id}
              required={lang === 'uz'}
              value={form.name[lang]}
              onChange={(e) => setText('name', e.target.value)}
            />
          )}
        </Field>
        <Field label={`${t('admin.menu.description')} (${LOCALE_LABELS[lang].short})`}>
          {(id) => (
            <Textarea
              id={id}
              rows={2}
              value={form.description[lang]}
              onChange={(e) => setText('description', e.target.value)}
            />
          )}
        </Field>
        <Field label={`${t('guest.dish.ingredients')} (${LOCALE_LABELS[lang].short})`}>
          {(id) => (
            <Input
              id={id}
              value={form.ingredients[lang]}
              onChange={(e) => setText('ingredients', e.target.value)}
            />
          )}
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label={t('admin.menu.category')}>
            {(id) => (
              <Select
                id={id}
                required
                value={form.categoryId}
                onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {loc(c.name)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t('admin.menu.price')}>
            {(id) => (
              <Input
                id={id}
                type="number"
                min={0}
                step={500}
                required
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: Number(e.target.value) }))}
              />
            )}
          </Field>
          <Field label={t('admin.menu.portion')}>
            {(id) => (
              <Input
                id={id}
                value={form.portion}
                placeholder="350 g"
                onChange={(e) => setForm((f) => ({ ...f, portion: e.target.value }))}
              />
            )}
          </Field>
          <Field label={t('admin.menu.prepMinutes')}>
            {(id) => (
              <Input
                id={id}
                type="number"
                min={0}
                max={240}
                value={form.prepMinutes}
                onChange={(e) => setForm((f) => ({ ...f, prepMinutes: Number(e.target.value) }))}
              />
            )}
          </Field>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-ink-2">{t('admin.menu.tags')}</p>
          <div className="flex flex-wrap gap-2">
            {TAGS.map((tag) => {
              const on = form.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      tags: on ? f.tags.filter((x) => x !== tag) : [...f.tags, tag],
                    }))
                  }
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-bold',
                    on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line',
                  )}
                >
                  {t(`guest.menu.tags.${tag}`)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-paper p-4">
          <div>
            <p className="font-semibold">{t('admin.menu.available')}</p>
            <p className="text-xs text-muted">{t('admin.menu.availableHint')}</p>
          </div>
          <Switch
            checked={form.available}
            onChange={(v) => setForm((f) => ({ ...f, available: v }))}
            label={t('admin.menu.available')}
          />
        </div>
        {!form.name.uz && <Badge tone="warn">{t('admin.menu.uzRequired')}</Badge>}
      </form>
    </Sheet>
  );
}

function CategoryEditor({
  category,
  onClose,
}: {
  category: CategoryDto | null;
  onClose: () => void;
}) {
  const t = useT();
  const [lang, setLang] = useState<Locale>('uz');
  const [form, setForm] = useState<CategoryInput>({
    name: category?.name ?? { uz: '', ru: '', en: '' },
    icon: category?.icon ?? '🍽️',
    targetMinutes: category?.targetMinutes ?? 15,
    sortOrder: category?.sortOrder ?? 0,
    active: category?.active ?? true,
  });
  const save = useAdminMutation(
    (body: CategoryInput) =>
      category
        ? api.put(`/admin/categories/${category.id}`, body)
        : api.post('/admin/categories', body),
    ['menu'],
    t('common.saved'),
  );
  const remove = useAdminMutation(
    () => api.del(`/admin/categories/${category!.id}`),
    ['menu'],
    t('common.deleted'),
  );

  return (
    <Sheet
      open
      onClose={onClose}
      side="center"
      size="md"
      title={category ? t('admin.menu.editCategory') : t('admin.menu.newCategory')}
      footer={
        <div className="flex gap-2">
          {category && (
            <Button
              variant="ghost"
              className="text-rose-700"
              loading={remove.isPending}
              onClick={() => remove.mutate(undefined, { onSuccess: onClose })}
            >
              {t('common.delete')}
            </Button>
          )}
          <Button
            className="ml-auto"
            variant="brand"
            loading={save.isPending}
            onClick={() => save.mutate(form, { onSuccess: onClose })}
            disabled={!form.name.uz}
          >
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-end gap-3">
          <Field label={t('admin.menu.icon')} className="w-20">
            {(id) => (
              <Input
                id={id}
                value={form.icon}
                maxLength={4}
                className="text-center text-xl"
                onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
              />
            )}
          </Field>
          <Field
            label={`${t('admin.menu.name')} (${LOCALE_LABELS[lang].short})`}
            className="flex-1"
          >
            {(id) => (
              <Input
                id={id}
                value={form.name[lang]}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: { ...f.name, [lang]: e.target.value } }))
                }
              />
            )}
          </Field>
          <LocaleTabs value={lang} onChange={setLang} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('admin.menu.targetMinutes')} hint={t('admin.menu.targetHint')}>
            {(id) => (
              <Input
                id={id}
                type="number"
                min={1}
                max={240}
                value={form.targetMinutes}
                onChange={(e) => setForm((f) => ({ ...f, targetMinutes: Number(e.target.value) }))}
              />
            )}
          </Field>
          <Field label={t('admin.menu.sortOrder')}>
            {(id) => (
              <Input
                id={id}
                type="number"
                min={0}
                value={form.sortOrder}
                onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) }))}
              />
            )}
          </Field>
        </div>
      </div>
    </Sheet>
  );
}
