import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { useT } from '@/i18n';
import { api } from '@/lib/api';
import { useAdminMutation } from './api';
import { useVault, VaultGate } from './vault';

/** Sets a new 4-digit PIN for one staff member (the admin's own too). */
export function PinDialog({
  person,
  onClose,
}: {
  person: { id: string; name: string };
  onClose: () => void;
}) {
  const t = useT();
  const [pin, setPin] = useState('');
  const [repeat, setRepeat] = useState('');
  const save = useAdminMutation(
    (value: string) => api.put(`/admin/staff/${person.id}`, { pin: value }),
    ['staff'],
    t('admin.pin.saved'),
  );
  const vaultOpen = useVault().data?.open === true;
  const mismatch = repeat.length === 4 && repeat !== pin;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pin.length === 4 && pin === repeat) save.mutate(pin, { onSuccess: onClose });
  };
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 4);

  return (
    <Sheet
      open
      onClose={onClose}
      side="center"
      size="sm"
      title={t('admin.pin.title')}
      description={person.name}
      footer={
        vaultOpen && (
          <Button
            block
            type="submit"
            form="pin-form"
            variant="brand"
            loading={save.isPending}
            disabled={pin.length !== 4 || pin !== repeat}
          >
            {t('common.save')}
          </Button>
        )
      }
    >
      <VaultGate compact>
        <form id="pin-form" onSubmit={submit} className="space-y-4">
          <Field label={t('admin.pin.new')} hint={t('admin.staff.pinHint')}>
            {(id) => (
              <Input
                id={id}
                autoFocus
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                value={pin}
                onChange={(e) => setPin(digits(e.target.value))}
                className="text-center font-mono text-2xl tracking-[0.6em]"
              />
            )}
          </Field>
          <Field
            label={t('admin.pin.repeat')}
            error={mismatch ? t('admin.pin.mismatch') : undefined}
          >
            {(id) => (
              <Input
                id={id}
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                value={repeat}
                onChange={(e) => setRepeat(digits(e.target.value))}
                className="text-center font-mono text-2xl tracking-[0.6em]"
              />
            )}
          </Field>
          <p className="text-sm text-muted">{t('admin.pin.note')}</p>
        </form>
      </VaultGate>
    </Sheet>
  );
}
