import { Bell, BellOff, LogOut } from 'lucide-react';
import { IconButton } from '@/components/ui/Button';
import { useT } from '@/i18n';
import { cn } from '@/lib/cn';
import { useLogout } from '../auth/auth';
import { useNotificationPermission } from './alerts';

export function ConnectionDot({
  connected,
  className,
}: {
  connected: boolean;
  className?: string;
}) {
  const t = useT();
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-semibold',
        connected ? 'text-emerald-700' : 'text-rose-700',
        className,
      )}
      role="status"
    >
      <span className={cn('size-2 rounded-full', connected ? 'bg-ok' : 'bg-late animate-pulse')} />
      {connected ? t('common.live') : t('common.offline')}
    </span>
  );
}

export function NotificationToggle({ className }: { className?: string }) {
  const t = useT();
  const { supported, permission, request } = useNotificationPermission();
  if (!supported) return null;
  return (
    <IconButton
      label={permission === 'granted' ? t('staff.notificationsOn') : t('staff.enableNotifications')}
      onClick={request}
      className={className}
    >
      {permission === 'granted' ? (
        <Bell className="size-5" />
      ) : (
        <BellOff className="size-5 text-muted" />
      )}
    </IconButton>
  );
}

export function LogoutButton({ className }: { className?: string }) {
  const t = useT();
  const logout = useLogout();
  return (
    <IconButton label={t('staff.logout')} onClick={logout} className={className}>
      <LogOut className="size-5" />
    </IconButton>
  );
}
