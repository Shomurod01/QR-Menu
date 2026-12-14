import type { FloorTableDto, TableInput, ZoneDto } from '@qr-menu/shared';
import { Copy, ExternalLink, Pencil, Plus, Printer, QrCode, RefreshCw, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { TABLE_STYLE } from '@/components/domain';
import { Button, IconButton } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Field';
import { PageLoader } from '@/components/ui/misc';
import { Sheet } from '@/components/ui/Sheet';
import { useT } from '@/i18n';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useFloor } from '../staff/api';
import { PageHeader } from './AdminLayout';
import { useAdminMutation, useSettings, useStaff, useZones } from './api';

/** Tables & QR codes (section 4): create tables, print codes, assign waiters per shift. */
export function TablesPage() {
  const t = useT();
  const { data: tables, isLoading } = useFloor('admin');
  const { data: zones } = useZones();
  const { data: staff } = useStaff();
  const waiters = useMemo(
    () => (staff ?? []).filter((s) => s.role === 'WAITER' && s.active),
    [staff],
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkWaiter, setBulkWaiter] = useState('');
  const [editing, setEditing] = useState<FloorTableDto | 'new' | null>(null);
  const [qrFor, setQrFor] = useState<FloorTableDto | null>(null);
  const [zoneOpen, setZoneOpen] = useState(false);

  const assign = useAdminMutation(
    (v: { tableIds: string[]; waiterId: string | null }) => api.post('/admin/tables/assign', v),
    ['floor', 'staff'],
    t('common.saved'),
  );

  if (isLoading || !tables || !zones) return <PageLoader />;

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <>
      <PageHeader
        title={t('admin.tables.title')}
        subtitle={t('admin.tables.subtitle', { n: tables.length })}
        actions={
          <>
            <Link to="/admin/tables/print" target="_blank">
              <Button variant="secondary" icon={<Printer className="size-4" />}>
                {t('admin.tables.printAll')}
              </Button>
            </Link>
            <Button
              variant="secondary"
              icon={<Plus className="size-4" />}
              onClick={() => setZoneOpen(true)}
            >
              {t('admin.tables.newZone')}
            </Button>
            <Button
              variant="brand"
              icon={<Plus className="size-4" />}
              onClick={() => setEditing('new')}
            >
              {t('admin.tables.newTable')}
            </Button>
          </>
        }
      />

      {selected.size > 0 && (
        <Card className="sticky top-16 z-20 mb-4 flex flex-wrap items-center gap-3 bg-brand-700 p-3 text-white lg:top-4">
          <span className="px-2 text-sm font-bold">
            {t('admin.tables.selected', { n: selected.size })}
          </span>
          <Select
            value={bulkWaiter}
            onChange={(e) => setBulkWaiter(e.target.value)}
            className="h-9 w-52 text-ink"
          >
            <option value="">{t('admin.floor.unassigned')}</option>
            {waiters.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
          <Button
            size="sm"
            variant="brand"
            loading={assign.isPending}
            onClick={() =>
              assign.mutate(
                { tableIds: [...selected], waiterId: bulkWaiter || null },
                { onSuccess: () => setSelected(new Set()) },
              )
            }
          >
            {t('admin.tables.assign')}
          </Button>
          <button
            type="button"
            className="ml-auto px-2 text-sm text-white/70 hover:text-white"
            onClick={() => setSelected(new Set())}
          >
            {t('common.cancel')}
          </button>
        </Card>
      )}

      <div className="space-y-6">
        {zones.map((zone) => {
          const list = tables.filter((tb) => tb.zone.id === zone.id);
          return (
            <Card key={zone.id} className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-line/60 px-5 py-3">
                <h2 className="font-bold">
                  {zone.name}{' '}
                  <span className="ml-1 text-sm font-semibold text-muted">{list.length}</span>
                </h2>
                <ZoneDelete zone={zone} disabled={list.length > 0} />
              </div>
              {list.length === 0 ? (
                <p className="px-5 py-6 text-sm text-muted">{t('admin.tables.emptyZone')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full table-fixed text-sm">
                    <thead>
                      <tr className="text-left text-xs text-muted">
                        <th className="w-14 px-5 py-2" />
                        <th className="w-20 px-3 py-2 font-semibold">{t('admin.tables.number')}</th>
                        <th className="w-24 px-3 py-2 font-semibold">{t('admin.tables.seats')}</th>
                        <th className="w-64 px-3 py-2 font-semibold">{t('admin.tables.waiter')}</th>
                        <th className="px-3 py-2 font-semibold">{t('admin.tables.state')}</th>
                        <th className="w-28 px-5 py-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/60">
                      {list.map((tb) => (
                        <tr key={tb.id} className={cn(selected.has(tb.id) && 'bg-brand-50/50')}>
                          <td className="px-5 py-2">
                            <input
                              type="checkbox"
                              className="size-4 accent-ink"
                              checked={selected.has(tb.id)}
                              onChange={() => toggle(tb.id)}
                              aria-label={t('common.tableN', { n: tb.number })}
                            />
                          </td>
                          <td className="px-3 py-2 text-base font-extrabold tabular">
                            {tb.number}
                          </td>
                          <td className="px-3 py-2 tabular">{tb.seats}</td>
                          <td className="px-3 py-2">
                            <Select
                              value={tb.waiter?.id ?? ''}
                              onChange={(e) =>
                                assign.mutate({
                                  tableIds: [tb.id],
                                  waiterId: e.target.value || null,
                                })
                              }
                              className="h-9 w-44 text-sm"
                              aria-label={t('admin.tables.waiter')}
                            >
                              <option value="">{t('admin.floor.unassigned')}</option>
                              {waiters.map((w) => (
                                <option key={w.id} value={w.id}>
                                  {w.name}
                                </option>
                              ))}
                            </Select>
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
                                TABLE_STYLE[tb.status].tile,
                              )}
                            >
                              <span
                                className={cn('size-1.5 rounded-full', TABLE_STYLE[tb.status].dot)}
                                aria-hidden
                              />
                              {t(`status.table.${tb.status}`)}
                            </span>
                          </td>
                          <td className="px-5 py-2">
                            <div className="flex justify-end gap-1">
                              <IconButton label={t('admin.tables.qr')} onClick={() => setQrFor(tb)}>
                                <QrCode className="size-4.5" />
                              </IconButton>
                              <IconButton label={t('common.edit')} onClick={() => setEditing(tb)}>
                                <Pencil className="size-4" />
                              </IconButton>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {editing && (
        <TableEditor
          table={editing === 'new' ? null : editing}
          zones={zones}
          waiters={waiters}
          nextNumber={Math.max(0, ...tables.map((x) => x.number)) + 1}
          onClose={() => setEditing(null)}
        />
      )}
      {qrFor && <QrSheet table={qrFor} onClose={() => setQrFor(null)} />}
      {zoneOpen && <ZoneEditor onClose={() => setZoneOpen(false)} />}
    </>
  );
}

function ZoneDelete({ zone, disabled }: { zone: ZoneDto; disabled: boolean }) {
  const t = useT();
  const del = useAdminMutation(
    () => api.del(`/admin/zones/${zone.id}`),
    ['zones', 'floor'],
    t('common.deleted'),
  );
  if (disabled) return null;
  return (
    <IconButton label={t('common.delete')} onClick={() => del.mutate(undefined)}>
      <Trash2 className="size-4 text-rose-700" />
    </IconButton>
  );
}

function ZoneEditor({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [name, setName] = useState('');
  const save = useAdminMutation(
    (n: string) => api.post('/admin/zones', { name: n }),
    ['zones', 'floor'],
    t('common.saved'),
  );
  return (
    <Sheet
      open
      onClose={onClose}
      side="center"
      size="sm"
      title={t('admin.tables.newZone')}
      footer={
        <Button
          block
          variant="brand"
          disabled={!name.trim()}
          loading={save.isPending}
          onClick={() => save.mutate(name.trim(), { onSuccess: onClose })}
        >
          {t('common.save')}
        </Button>
      }
    >
      <Field label={t('admin.tables.zoneName')} hint={t('admin.tables.zoneHint')}>
        {(id) => <Input id={id} autoFocus value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
    </Sheet>
  );
}

function TableEditor({
  table,
  zones,
  waiters,
  nextNumber,
  onClose,
}: {
  table: FloorTableDto | null;
  zones: ZoneDto[];
  waiters: { id: string; name: string }[];
  nextNumber: number;
  onClose: () => void;
}) {
  const t = useT();
  const [form, setForm] = useState<TableInput>({
    number: table?.number ?? nextNumber,
    seats: table?.seats ?? 4,
    zoneId: table?.zone.id ?? zones[0]?.id ?? '',
    waiterId: table?.waiter?.id ?? null,
  });
  const save = useAdminMutation(
    (body: TableInput) =>
      table ? api.put(`/admin/tables/${table.id}`, body) : api.post('/admin/tables', body),
    ['floor', 'staff'],
    t('common.saved'),
  );
  const remove = useAdminMutation(
    () => api.del(`/admin/tables/${table!.id}`),
    ['floor'],
    t('common.deleted'),
  );

  return (
    <Sheet
      open
      onClose={onClose}
      side="center"
      size="sm"
      title={table ? t('common.tableN', { n: table.number }) : t('admin.tables.newTable')}
      footer={
        <div className="flex gap-2">
          {table && (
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
          >
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('admin.tables.number')}>
          {(id) => (
            <Input
              id={id}
              type="number"
              min={1}
              value={form.number}
              onChange={(e) => setForm((f) => ({ ...f, number: Number(e.target.value) }))}
            />
          )}
        </Field>
        <Field label={t('admin.tables.seats')}>
          {(id) => (
            <Input
              id={id}
              type="number"
              min={1}
              max={50}
              value={form.seats}
              onChange={(e) => setForm((f) => ({ ...f, seats: Number(e.target.value) }))}
            />
          )}
        </Field>
        <Field label={t('admin.tables.zone')} className="col-span-2">
          {(id) => (
            <Select
              id={id}
              value={form.zoneId}
              onChange={(e) => setForm((f) => ({ ...f, zoneId: e.target.value }))}
            >
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('admin.tables.waiter')} className="col-span-2">
          {(id) => (
            <Select
              id={id}
              value={form.waiterId ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, waiterId: e.target.value || null }))}
            >
              <option value="">{t('admin.floor.unassigned')}</option>
              {waiters.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
    </Sheet>
  );
}

function QrSheet({ table, onClose }: { table: FloorTableDto; onClose: () => void }) {
  const t = useT();
  const { data: settings } = useSettings();
  const [version, setVersion] = useState(0);
  const regenerate = useAdminMutation(
    () => api.post(`/admin/tables/${table.id}/regenerate-code`),
    ['floor'],
    t('admin.tables.regenerated'),
  );
  const url = `${(settings?.publicBaseUrl ?? window.location.origin).replace(/\/$/, '')}/t/${table.code}`;

  return (
    <Sheet
      open
      onClose={onClose}
      side="center"
      size="sm"
      title={t('common.tableN', { n: table.number })}
      description={table.zone.name}
    >
      <div className="flex flex-col items-center">
        <div className="rounded-3xl border border-line bg-surface p-4">
          <img
            src={`/api/admin/tables/${table.id}/qr?v=${version}-${table.code}`}
            alt={t('admin.tables.qr')}
            className="size-56"
          />
        </div>
        <p className="mt-3 max-w-full truncate rounded-lg bg-paper px-3 py-1.5 font-mono text-xs">
          {url}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            icon={<Copy className="size-4" />}
            onClick={() =>
              void navigator.clipboard?.writeText(url).then(() => toast.success(t('common.copied')))
            }
          >
            {t('common.copy')}
          </Button>
          <a href={url} target="_blank" rel="noreferrer">
            <Button size="sm" variant="secondary" icon={<ExternalLink className="size-4" />}>
              {t('admin.tables.openAsGuest')}
            </Button>
          </a>
          <Button
            size="sm"
            variant="ghost"
            className="text-rose-700"
            icon={<RefreshCw className="size-4" />}
            loading={regenerate.isPending}
            onClick={() =>
              regenerate.mutate(undefined, { onSuccess: () => setVersion((v) => v + 1) })
            }
          >
            {t('admin.tables.regenerate')}
          </Button>
        </div>
        <p className="mt-3 text-center text-xs text-muted">{t('admin.tables.regenerateHint')}</p>
      </div>
    </Sheet>
  );
}

/** Printable sheet with one QR card per table (opened in a new tab). */
export function PrintQrPage() {
  const t = useT();
  const { data: tables } = useFloor('admin');
  const { data: settings } = useSettings();
  if (!tables || !settings) return <PageLoader />;
  return (
    <div className="bg-surface p-6">
      <div className="no-print mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold">{t('admin.tables.printAll')}</h1>
        <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
          {t('admin.tables.print')}
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
        {tables.map((tb) => (
          <div
            key={tb.id}
            className="flex break-inside-avoid flex-col items-center rounded-3xl border-2 border-dashed border-line p-6 text-center"
          >
            <p className="font-display text-lg font-bold tracking-tight">
              {settings.restaurantName}
            </p>
            <img
              src={`/api/admin/tables/${tb.id}/qr?c=${tb.code}`}
              alt=""
              className="my-3 size-44"
            />
            <p className="text-3xl font-black">{t('common.tableN', { n: tb.number })}</p>
            <p className="mt-1 text-xs text-muted">{t('admin.tables.scanToOrder')}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
