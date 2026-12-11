import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/misc';
import { useT } from '@/i18n';

export function NotFound() {
  const t = useT();
  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper">
      <EmptyState
        icon="🧭"
        title={t('errors.notFoundTitle')}
        description={t('errors.notFoundText')}
        action={
          <Link to="/">
            <Button>{t('common.home')}</Button>
          </Link>
        }
      />
    </div>
  );
}
