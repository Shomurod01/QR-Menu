import { useQueryClient } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { useT } from '@/i18n';
import { api } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';

/** Admin-only "reports to zero", behind a typed confirmation because it cannot be undone. */
export function ResetReports() {
  const t = useT();
  const qc = useQueryClient();
  const errorMessage = useErrorMessage();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const word = t('admin.reset.word');
  const ready = typed.trim().toUpperCase() === word.toUpperCase();

  const run = async () => {
    setBusy(true);
    try {
      await api.post('/admin/reset-activity', { confirm: 'RESET' });
      await qc.invalidateQueries();
      toast.success(t('admin.reset.done'));
      setOpen(false);
      setTyped('');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant="secondary"
        icon={<RotateCcw className="size-4" />}
        onClick={() => setOpen(true)}
      >
        {t('admin.reset.button')}
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        side="center"
        size="sm"
        title={t('admin.reset.title')}
        footer={
          <Button block variant="danger" loading={busy} disabled={!ready} onClick={run}>
            {t('admin.reset.confirm')}
          </Button>
        }
      >
        <div className="space-y-3 text-sm text-ink-2">
          <p>{t('admin.reset.what')}</p>
          <p>{t('admin.reset.kept')}</p>
          <p className="rounded-xl bg-late-soft px-3 py-2 font-semibold text-rose-800">
            {t('admin.reset.warning')}
          </p>
          <Field label={t('admin.reset.type', { word })}>
            {(id) => (
              <Input
                id={id}
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            )}
          </Field>
        </div>
      </Sheet>
    </>
  );
}
